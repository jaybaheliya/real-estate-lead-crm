import { createClient } from "@/lib/supabase/server";
import { LeadsTableClient } from "@/components/leads/leads-table-client";
import type { Agent, LeadWithAgent } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const supabase = createClient();

  const [leadsRes, agentsRes, templatesRes] = await Promise.all([
    supabase
      .from("leads")
      .select("*, agent:agents(id, name, phone, role)")
      .order("created_at", { ascending: false }),
    supabase.from("agents").select("*").eq("is_active", true).order("name"),
    supabase
      .from("whatsapp_templates")
      .select("message")
      .eq("is_default", true)
      .limit(1),
  ]);

  const defaultTemplate =
    templatesRes.data?.[0]?.message ||
    "Hi {{name}}, thank you for enquiring about {{project}}. How can we assist you today?";

  return (
    <LeadsTableClient
      initialLeads={(leadsRes.data as LeadWithAgent[]) ?? []}
      agents={(agentsRes.data as Agent[]) ?? []}
      defaultWhatsappTemplate={defaultTemplate}
    />
  );
}
