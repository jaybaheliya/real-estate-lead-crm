import { createClient } from "@/lib/supabase/server";
import { LeaderboardClient } from "@/components/leaderboard/leaderboard-client";
import type { Activity, Agent, Deal, Lead, SiteVisit } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const supabase = createClient();

  const [agentsRes, leadsRes, activitiesRes, visitsRes, dealsRes] =
    await Promise.all([
      supabase.from("agents").select("*").eq("is_active", true).order("name"),
      supabase.from("leads").select("id, assigned_to"),
      supabase
        .from("activities")
        .select("lead_id, type, created_at, created_by")
        .eq("type", "call"),
      supabase
        .from("site_visits")
        .select("agent_id, status, scheduled_at"),
      supabase
        .from("deals")
        .select("agent_id, final_price, commission_amount, closed_at"),
    ]);

  return (
    <LeaderboardClient
      agents={(agentsRes.data as Agent[]) ?? []}
      leads={(leadsRes.data as Pick<Lead, "id" | "assigned_to">[]) ?? []}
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
