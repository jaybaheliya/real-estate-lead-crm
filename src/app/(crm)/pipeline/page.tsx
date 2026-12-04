import { createClient } from "@/lib/supabase/server";
import { KanbanBoard } from "@/components/pipeline/kanban-board";
import type {
  Activity,
  Agent,
  LeadWithAgent,
  UnitWithRelations,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const supabase = createClient();

  const [leadsRes, agentsRes, activitiesRes, unitsRes] = await Promise.all([
    supabase
      .from("leads")
      .select("*, agent:agents(id, name, phone, role)")
      .order("updated_at", { ascending: false }),
    supabase.from("agents").select("*").eq("is_active", true).order("name"),
    supabase
      .from("activities")
      .select("lead_id, content, created_at")
      .order("created_at", { ascending: false })
      .limit(400),
    supabase
      .from("units")
      .select(
        "*, project:projects(id, name, slug, location), tower:towers(id, name, total_floors)"
      )
      .order("unit_no"),
  ]);

  const latestActivityMap = new Map<
    string,
    { content: string; created_at: string }
  >();
  (
    activitiesRes.data as Pick<Activity, "lead_id" | "content" | "created_at">[] | null
  )?.forEach((act) => {
    if (!latestActivityMap.has(act.lead_id)) {
      latestActivityMap.set(act.lead_id, {
        content: act.content,
        created_at: act.created_at,
      });
    }
  });

  const enrichedLeads: LeadWithAgent[] = (
    (leadsRes.data as LeadWithAgent[]) ?? []
  ).map((lead) => {
    const last = latestActivityMap.get(lead.id);
    return {
      ...lead,
      last_activity_at: last?.created_at ?? null,
      last_activity_content: last?.content ?? null,
    };
  });

  return (
    <KanbanBoard
      initialLeads={enrichedLeads}
      agents={(agentsRes.data as Agent[]) ?? []}
      units={(unitsRes.data as UnitWithRelations[]) ?? []}
    />
  );
}
