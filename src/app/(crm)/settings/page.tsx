import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "@/components/settings/settings-client";
import type { Agent, WhatsappTemplate } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = createClient();

  const [agentsRes, templatesRes] = await Promise.all([
    supabase.from("agents").select("*").order("name"),
    supabase
      .from("whatsapp_templates")
      .select("*")
      .order("is_default", { ascending: false }),
  ]);

  return (
    <SettingsClient
      initialAgents={(agentsRes.data as Agent[]) ?? []}
      initialTemplates={(templatesRes.data as WhatsappTemplate[]) ?? []}
    />
  );
}
