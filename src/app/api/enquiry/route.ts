import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateIndianPhone } from "@/lib/phone";
import { parseBudgetToINR } from "@/lib/format";
import { recalculateAndSaveLeadScore } from "@/lib/lead-scoring";

const EnquirySchema = z.object({
  projectSlug: z.string().min(1),
  projectName: z.string().min(1),
  projectLocation: z.string().optional(),
  name: z.string().min(2).max(120),
  phone: z.string().min(10).max(20),
  budgetRange: z.string().min(1),
  bhk: z.string().min(1),
  // Honeypot field - bots often fill this
  website_url: z.string().optional(),
});

// Simple sliding-window rate limit per IP (5 requests / 10 mins)
const rateLimitStore = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_REQUESTS = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitStore.get(ip) || []).filter(
    (t) => now - t < WINDOW_MS
  );
  if (timestamps.length >= MAX_REQUESTS) {
    rateLimitStore.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimitStore.set(ip, timestamps);
  return false;
}

function parseBudgetRangeString(range: string): {
  min: number | null;
  max: number | null;
} {
  if (range.includes("-")) {
    const [a, b] = range.split("-");
    return { min: parseBudgetToINR(a), max: parseBudgetToINR(b) };
  }
  const single = parseBudgetToINR(range);
  return { min: single, max: single };
}

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Too many enquiries submitted. Please try again in a few minutes." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = EnquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fill in your name, mobile number, budget, and BHK." },
        { status: 400 }
      );
    }

    // Honeypot check: pretend success without writing to DB
    if (parsed.data.website_url && parsed.data.website_url.trim().length > 0) {
      return NextResponse.json({ ok: true, id: "accepted" });
    }

    const phoneCheck = validateIndianPhone(parsed.data.phone);
    if (!phoneCheck.valid || !phoneCheck.normalized) {
      return NextResponse.json(
        { error: phoneCheck.error || "Invalid Indian mobile number." },
        { status: 400 }
      );
    }

    const { min, max } = parseBudgetRangeString(parsed.data.budgetRange);
    const admin = createAdminClient();

    const { data: existing } = await admin
      .from("leads")
      .select("id")
      .eq("phone", phoneCheck.normalized)
      .maybeSingle();

    let leadId = existing?.id;

    if (leadId) {
      await admin
        .from("leads")
        .update({
          name: parsed.data.name.trim(),
          project_interest: parsed.data.projectName,
          location_pref: parsed.data.projectLocation || null,
          bhk: parsed.data.bhk,
          budget_min: min,
          budget_max: max,
          campaign_name: `Website: ${parsed.data.projectSlug}`,
        })
        .eq("id", leadId);
    } else {
      const { data: inserted, error: insErr } = await admin
        .from("leads")
        .insert({
          name: parsed.data.name.trim(),
          phone: phoneCheck.normalized,
          source: "Website",
          project_interest: parsed.data.projectName,
          location_pref: parsed.data.projectLocation || null,
          bhk: parsed.data.bhk,
          budget_min: min,
          budget_max: max,
          campaign_name: `Website: ${parsed.data.projectSlug}`,
          status: "new",
        })
        .select("id")
        .single();

      if (insErr || !inserted) {
        return NextResponse.json(
          { error: insErr?.message || "Failed to save enquiry" },
          { status: 500 }
        );
      }
      leadId = inserted.id;
    }

    await admin.from("activities").insert({
      lead_id: leadId,
      type: "note",
      content: `Enquiry submitted on public project page (/enquiry/${parsed.data.projectSlug})`,
      created_by: "Website Form",
    });

    await recalculateAndSaveLeadScore(admin, leadId);

    return NextResponse.json({ ok: true, id: leadId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Enquiry submission failed" },
      { status: 500 }
    );
  }
}
