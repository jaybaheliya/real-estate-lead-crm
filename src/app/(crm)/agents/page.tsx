import { createClient } from "@/lib/supabase/server";
import { AgentsClient } from "@/components/agents/agents-client";
import type {
  Activity,
  Agent,
  Deal,
  Lead,
  SiteVisit,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AgentsPage() {
  const supabase = createClient();

  const [agentsRes, leadsRes, activitiesRes, visitsRes, dealsRes] =
    await Promise.all([
      supabase.from("agents").select("*").order("name"),
      supabase
        .from("leads")
        .select("id, name, assigned_to, status, score_tier, score"),
      supabase
        .from("activities")
        .select("id, lead_id, type, content, created_at, created_by")
        .order("created_at", { ascending: false })
        .limit(400),
      supabase
        .from("site_visits")
        .select("id, lead_id, agent_id, status, scheduled_at"),
      supabase
        .from("deals")
        .select("id, agent_id, final_price, commission_amount, closed_at"),
    ]);

  return (
    <AgentsClient
      initialAgents={(agentsRes.data as Agent[]) ?? []}
      leads={
        (leadsRes.data as Pick<
          Lead,
          "id" | "name" | "assigned_to" | "status" | "score_tier" | "score"
        >[]) ?? []
      }
      activities={
        (activitiesRes.data as Pick<
          Activity,
          "id" | "lead_id" | "type" | "content" | "created_at" | "created_by"
        >[]) ?? []
      }
      visits={
        (visitsRes.data as Pick<
          SiteVisit,
          "id" | "lead_id" | "agent_id" | "status" | "scheduled_at"
        >[]) ?? []
      }
      deals={
        (dealsRes.data as Pick<
          Deal,
          "id" | "agent_id" | "final_price" | "commission_amount" | "closed_at"
        >[]) ?? []
      }
    />
  );
}
