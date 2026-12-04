import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import {
  buildFullCrmWorkbook,
  buildLeadsWorkbook,
} from "@/lib/export-excel";
import type {
  Activity,
  Agent,
  LeadWithAgent,
  MetaCampaignStat,
  WhatsappTemplate,
} from "@/types/database";

export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const scope = request.nextUrl.searchParams.get("scope") || "all";
    const dateSlug = new Date().toISOString().slice(0, 10);

    if (scope === "leads") {
      const { data: leads, error } = await supabase
        .from("leads")
        .select("*, agent:agents(id, name, phone, role)")
        .order("created_at", { ascending: false });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const wb = buildLeadsWorkbook((leads as LeadWithAgent[]) ?? []);
      const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="propflow-leads-${dateSlug}.xlsx"`,
        },
      });
    }

    const [leadsRes, activitiesRes, agentsRes, statsRes, templatesRes] =
      await Promise.all([
        supabase
          .from("leads")
          .select("*, agent:agents(id, name, phone, role)")
          .order("created_at", { ascending: false }),
        supabase
          .from("activities")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("agents").select("*").order("name"),
        supabase
          .from("meta_campaign_stats")
          .select("*")
          .order("date", { ascending: false }),
        supabase
          .from("whatsapp_templates")
          .select("*")
          .order("is_default", { ascending: false }),
      ]);

    const firstError =
      leadsRes.error ||
      activitiesRes.error ||
      agentsRes.error ||
      statsRes.error ||
      templatesRes.error;

    if (firstError) {
      return NextResponse.json({ error: firstError.message }, { status: 500 });
    }

    const leads = (leadsRes.data as LeadWithAgent[]) ?? [];
    const leadLookup = new Map(leads.map((l) => [l.id, l]));
    const activities = ((activitiesRes.data as Activity[]) ?? []).map((a) => ({
      ...a,
      lead_name: leadLookup.get(a.lead_id)?.name,
      lead_phone: leadLookup.get(a.lead_id)?.phone,
    }));

    const wb = buildFullCrmWorkbook({
      leads,
      activities,
      agents: (agentsRes.data as Agent[]) ?? [],
      campaignStats: (statsRes.data as MetaCampaignStat[]) ?? [],
      templates: (templatesRes.data as WhatsappTemplate[]) ?? [],
    });

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="propflow-full-crm-${dateSlug}.xlsx"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Excel export failed" },
      { status: 500 }
    );
  }
}
