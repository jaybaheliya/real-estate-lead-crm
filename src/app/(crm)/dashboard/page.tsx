import { createClient } from "@/lib/supabase/server";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import type {
  Activity,
  Agent,
  Deal,
  LeadWithAgent,
  MetaCampaignStat,
  SiteVisit,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = createClient();

  const [
    leadsRes,
    statsRes,
    templatesRes,
    agentsRes,
    activitiesRes,
    visitsRes,
    dealsRes,
  ] = await Promise.all([
    supabase
      .from("leads")
      .select("*, agent:agents(id, name, phone, role)")
      .order("created_at", { ascending: false }),
    supabase
      .from("meta_campaign_stats")
      .select("*")
      .order("date", { ascending: false }),
    supabase
      .from("whatsapp_templates")
      .select("message")
      .eq("is_default", true)
      .limit(1),
    supabase.from("agents").select("*").eq("is_active", true).order("name"),
    supabase
      .from("activities")
      .select("lead_id, type, created_at, created_by")
      .eq("type", "call"),
    supabase.from("site_visits").select("agent_id, status, scheduled_at"),
    supabase
      .from("deals")
      .select("agent_id, final_price, commission_amount, closed_at"),
  ]);

  const defaultTemplate =
    templatesRes.data?.[0]?.message ||
    "Hi {{name}}, thank you for enquiring about {{project}}!";

  return (
    <DashboardClient
      leads={(leadsRes.data as LeadWithAgent[]) ?? []}
      campaignStats={(statsRes.data as MetaCampaignStat[]) ?? []}
      defaultWhatsappTemplate={defaultTemplate}
      agents={(agentsRes.data as Agent[]) ?? []}
      activities={
        (activitiesRes.data as Pick<
          Activity,
          "lead_id" | "type" | "created_at" | "created_by"
        >[]) ?? []
      }
      visits={
        (visitsRes.data as Pick<
          SiteVisit,
          "agent_id" | "status" | "scheduled_at"
        >[]) ?? []
      }
      deals={
        (dealsRes.data as Pick<
          Deal,
          "agent_id" | "final_price" | "commission_amount" | "closed_at"
        >[]) ?? []
      }
    />
  );
}
