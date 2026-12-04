import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import {
  extractLeadCountFromActions,
  formatAdAccountId,
  type MetaInsightAction,
} from "@/lib/meta-mapper";

interface GraphInsightRow {
  campaign_id: string;
  campaign_name: string;
  spend: string;
  date_start: string;
  actions?: MetaInsightAction[];
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const metaAccountId = body?.metaAccountId as string | undefined;

    const admin = createAdminClient();
    let query = admin.from("meta_accounts").select("*");
    if (metaAccountId) {
      query = query.eq("id", metaAccountId);
    }

    const { data: accounts, error: accErr } = await query;
    if (accErr) {
      return NextResponse.json({ error: accErr.message }, { status: 500 });
    }

    if (!accounts || accounts.length === 0) {
      return NextResponse.json(
        { error: "No connected Meta accounts found." },
        { status: 404 }
      );
    }

    let totalSyncedRows = 0;
    const errors: string[] = [];

    for (const account of accounts) {
      try {
        const token = decryptSecret(account.access_token);
        const adAccountId = formatAdAccountId(account.ad_account_id);
        const insightsUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(
          adAccountId
        )}/insights?level=campaign&date_preset=last_30d&time_increment=1&limit=500&fields=campaign_id,campaign_name,spend,actions,date_start&access_token=${encodeURIComponent(
          token
        )}`;

        const res = await fetch(insightsUrl);
        const json = (await res.json()) as {
          data?: GraphInsightRow[];
          error?: { message?: string };
        };

        if (!res.ok || json.error) {
          errors.push(
            `${account.name}: ${json.error?.message || "Graph API request failed"}`
          );
          continue;
        }

        const rows = (json.data || []).map((row) => ({
          meta_account_id: account.id,
          campaign_id: row.campaign_id,
          campaign_name: row.campaign_name,
          spend: Number(row.spend || 0),
          leads_count: extractLeadCountFromActions(row.actions),
          date: row.date_start,
        }));

        if (rows.length > 0) {
          const { error: upsertErr } = await admin
            .from("meta_campaign_stats")
            .upsert(rows, {
              onConflict: "meta_account_id,campaign_id,date",
            });

          if (upsertErr) {
            errors.push(`${account.name}: ${upsertErr.message}`);
            continue;
          }
          totalSyncedRows += rows.length;
        }

        await admin
          .from("meta_accounts")
          .update({ last_synced_at: new Date().toISOString() })
          .eq("id", account.id);
      } catch (innerErr) {
        errors.push(
          `${account.name}: ${
            innerErr instanceof Error ? innerErr.message : "Sync error"
          }`
        );
      }
    }

    return NextResponse.json({
      syncedRows: totalSyncedRows,
      accountsProcessed: accounts.length,
      errors,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Meta sync failed" },
      { status: 500 }
    );
  }
}
