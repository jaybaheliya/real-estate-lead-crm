import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import {
  mapMetaLeadToCrm,
  type MetaLeadGraphResponse,
} from "@/lib/meta-mapper";

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) return true; // Optional in local testing when META_APP_SECRET is unset
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");

  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * GET /api/meta/webhook
 * Meta Webhook verification handshake (`hub.challenge`).
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && token && expectedToken && token === expectedToken) {
    return new Response(challenge || "", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

interface WebhookChange {
  field: string;
  value?: {
    leadgen_id?: string;
    page_id?: string;
    form_id?: string;
    ad_id?: string;
  };
}

interface WebhookEntry {
  id?: string;
  changes?: WebhookChange[];
}

/**
 * POST /api/meta/webhook
 * Receives Meta `leadgen` webhook events, fetches full lead details via Graph API,
 * normalizes the Indian phone number, upserts into `leads`, and inserts an activity
 * so Supabase Realtime notifies connected CRM tabs.
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-hub-signature-256");

    if (!verifyMetaSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as {
      object?: string;
      entry?: WebhookEntry[];
    };

    if (payload.object !== "page" || !Array.isArray(payload.entry)) {
      return NextResponse.json({ received: true, processed: 0 });
    }

    const admin = createAdminClient();
    let processed = 0;

    for (const entry of payload.entry) {
      for (const change of entry.changes || []) {
        if (change.field !== "leadgen") continue;
        const leadgenId = change.value?.leadgen_id;
        const pageId = change.value?.page_id || entry.id;
        if (!leadgenId || !pageId) continue;

        const { data: account, error: accErr } = await admin
          .from("meta_accounts")
          .select("*")
          .eq("page_id", pageId)
          .single();

        if (accErr || !account) {
          console.error(`Meta account not found for page_id=${pageId}`);
          continue;
        }

        const pageToken = decryptSecret(account.access_token);
        const graphUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(
          leadgenId
        )}?fields=id,created_time,field_data,ad_name,campaign_name,form_id&access_token=${encodeURIComponent(
          pageToken
        )}`;

        const graphRes = await fetch(graphUrl);
        if (!graphRes.ok) {
          const errText = await graphRes.text();
          console.error(`Graph API error for leadgen ${leadgenId}: ${errText}`);
          continue;
        }

        const graphData = (await graphRes.json()) as MetaLeadGraphResponse;

        // Fetch form name if available
        if (graphData.form_id && !graphData.form_name) {
          try {
            const formRes = await fetch(
              `https://graph.facebook.com/v21.0/${encodeURIComponent(
                graphData.form_id
              )}?fields=name&access_token=${encodeURIComponent(pageToken)}`
            );
            if (formRes.ok) {
              const formJson = (await formRes.json()) as { name?: string };
              graphData.form_name = formJson.name;
            }
          } catch {
            // Optional enrichment
          }
        }

        const mapped = mapMetaLeadToCrm(graphData);
        if (!mapped) {
          console.warn(`Skipped Meta lead ${leadgenId}: invalid or missing Indian phone`);
          continue;
        }

        const { data: existing } = await admin
          .from("leads")
          .select("id")
          .eq("phone", mapped.phone)
          .maybeSingle();

        let leadId = existing?.id;

        if (leadId) {
          await admin
            .from("leads")
            .update({
              name: mapped.name,
              email: mapped.email,
              campaign_name: mapped.campaign_name,
              ad_name: mapped.ad_name,
              form_name: mapped.form_name,
              project_interest: mapped.project_interest,
              bhk: mapped.bhk,
              location_pref: mapped.location_pref,
              budget_min: mapped.budget_min,
              budget_max: mapped.budget_max,
            })
            .eq("id", leadId);
        } else {
          const { data: inserted, error: insertErr } = await admin
            .from("leads")
            .insert({
              ...mapped,
              status: "new",
            })
            .select("id")
            .single();

          if (insertErr || !inserted) {
            console.error("Failed to insert Meta lead:", insertErr?.message);
            continue;
          }
          leadId = inserted.id;
        }

        await admin.from("activities").insert({
          lead_id: leadId,
          type: "note",
          content: `Lead received from Meta${
            mapped.campaign_name ? ` (${mapped.campaign_name})` : ""
          }`,
          created_by: "Meta Webhook",
        });

        processed++;
      }
    }

    return NextResponse.json({ received: true, processed });
  } catch (err) {
    console.error("Meta webhook error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook failed" },
      { status: 500 }
    );
  }
}
