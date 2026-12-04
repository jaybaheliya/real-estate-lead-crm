import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { normalizeIndianPhone } from "@/lib/phone";

const ImportLeadSchema = z.object({
  name: z.string().min(1),
  phone: z.string().min(10),
  email: z.string().nullable().optional(),
  source: z.enum(["Meta", "Excel", "Manual", "Walk-in"]).optional(),
  project_interest: z.string().nullable().optional(),
  bhk: z.string().nullable().optional(),
  location_pref: z.string().nullable().optional(),
  budget_min: z.number().nullable().optional(),
  budget_max: z.number().nullable().optional(),
  campaign_name: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const ImportPayloadSchema = z.object({
  rows: z.array(ImportLeadSchema).min(1).max(2000),
  duplicateMode: z.enum(["skip", "update"]),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = ImportPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid import payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { rows, duplicateMode } = parsed.data;

    // Deduplicate within the uploaded file itself by normalized phone
    const uniqueByPhone = new Map<string, z.infer<typeof ImportLeadSchema>>();
    let invalidPhoneCount = 0;
    let inFileDuplicateCount = 0;

    for (const row of rows) {
      const normalized = normalizeIndianPhone(row.phone);
      if (!normalized) {
        invalidPhoneCount++;
        continue;
      }
      if (uniqueByPhone.has(normalized)) {
        inFileDuplicateCount++;
        if (duplicateMode === "update") {
          uniqueByPhone.set(normalized, { ...row, phone: normalized });
        }
        continue;
      }
      uniqueByPhone.set(normalized, { ...row, phone: normalized });
    }

    const phones = Array.from(uniqueByPhone.keys());
    if (phones.length === 0) {
      return NextResponse.json({
        totalReceived: rows.length,
        insertedCount: 0,
        updatedCount: 0,
        skippedDuplicateCount: inFileDuplicateCount,
        invalidPhoneCount,
      });
    }

    // Fetch existing leads matching any of these phones (chunked by 200)
    const existingByPhone = new Map<string, string>();
    for (let i = 0; i < phones.length; i += 200) {
      const chunk = phones.slice(i, i + 200);
      const { data: existing, error: fetchError } = await supabase
        .from("leads")
        .select("id, phone")
        .in("phone", chunk);

      if (fetchError) {
        return NextResponse.json({ error: fetchError.message }, { status: 500 });
      }
      existing?.forEach((row) => existingByPhone.set(row.phone, row.id));
    }

    const toInsert: Record<string, unknown>[] = [];
    const toUpdate: { id: string; payload: Record<string, unknown> }[] = [];
    let skippedDuplicateCount = inFileDuplicateCount;

    for (const [phone, row] of Array.from(uniqueByPhone.entries())) {
      const existingId = existingByPhone.get(phone);
      if (existingId) {
        if (duplicateMode === "skip") {
          skippedDuplicateCount++;
        } else {
          const updateFields: Record<string, unknown> = { name: row.name };
          if (row.email) updateFields.email = row.email;
          if (row.project_interest) updateFields.project_interest = row.project_interest;
          if (row.bhk) updateFields.bhk = row.bhk;
          if (row.location_pref) updateFields.location_pref = row.location_pref;
          if (row.budget_min !== null && row.budget_min !== undefined)
            updateFields.budget_min = row.budget_min;
          if (row.budget_max !== null && row.budget_max !== undefined)
            updateFields.budget_max = row.budget_max;
          if (row.campaign_name) updateFields.campaign_name = row.campaign_name;
          if (row.notes) updateFields.notes = row.notes;
          toUpdate.push({ id: existingId, payload: updateFields });
        }
      } else {
        toInsert.push({
          name: row.name,
          phone,
          email: row.email || null,
          source: row.source || "Excel",
          project_interest: row.project_interest || null,
          bhk: row.bhk || null,
          location_pref: row.location_pref || null,
          budget_min: row.budget_min ?? null,
          budget_max: row.budget_max ?? null,
          campaign_name: row.campaign_name || null,
          notes: row.notes || null,
          status: "new",
        });
      }
    }

    let insertedCount = 0;
    const insertedActivities: Record<string, unknown>[] = [];

    for (let i = 0; i < toInsert.length; i += 200) {
      const chunk = toInsert.slice(i, i + 200);
      const { data: inserted, error: insertError } = await supabase
        .from("leads")
        .insert(chunk)
        .select("id");

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }
      if (inserted) {
        insertedCount += inserted.length;
        for (const lead of inserted) {
          insertedActivities.push({
            lead_id: lead.id,
            type: "note",
            content: "Lead imported via Excel/CSV",
            created_by: user.email || "Import Wizard",
          });
        }
      }
    }

    let updatedCount = 0;
    for (const item of toUpdate) {
      const { error: updateError } = await supabase
        .from("leads")
        .update(item.payload)
        .eq("id", item.id);
      if (!updateError) {
        updatedCount++;
        insertedActivities.push({
          lead_id: item.id,
          type: "note",
          content: "Lead details updated via Excel/CSV re-import",
          created_by: user.email || "Import Wizard",
        });
      }
    }

    if (insertedActivities.length > 0) {
      for (let i = 0; i < insertedActivities.length; i += 200) {
        await supabase
          .from("activities")
          .insert(insertedActivities.slice(i, i + 200));
      }
    }

    return NextResponse.json({
      totalReceived: rows.length,
      insertedCount,
      updatedCount,
      skippedDuplicateCount,
      invalidPhoneCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Import failed" },
      { status: 500 }
    );
  }
}
