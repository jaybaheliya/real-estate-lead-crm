import { createClient } from "@/lib/supabase/server";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import type { LeadWithAgent, MetaCampaignStat } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = createClient();

  const [leadsRes, statsRes, templatesRes] = await Promise.all([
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
  ]);

  const defaultTemplate =
    templatesRes.data?.[0]?.message ||
    "Hi {{name}}, thank you for enquiring about {{project}}!";

  return (
    <DashboardClient
      leads={(leadsRes.data as LeadWithAgent[]) ?? []}
      campaignStats={(statsRes.data as MetaCampaignStat[]) ?? []}
      defaultWhatsappTemplate={defaultTemplate}
    />
  );
}
