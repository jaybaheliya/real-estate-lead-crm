import { createClient } from "@/lib/supabase/server";
import { TodayDigestClient } from "@/components/today/today-client";
import type { LeadWithAgent } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const supabase = createClient();

  const [leadsRes, templatesRes] = await Promise.all([
    supabase
      .from("leads")
      .select("*, agent:agents(id, name, phone, role)")
      .order("score", { ascending: false }),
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
    <TodayDigestClient
      leads={(leadsRes.data as LeadWithAgent[]) ?? []}
      defaultTemplate={defaultTemplate}
    />
  );
}
