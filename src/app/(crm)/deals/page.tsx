import { createClient } from "@/lib/supabase/server";
import { DealsClient } from "@/components/deals/deals-client";
import type {
  Agent,
  DealWithDetails,
  Lead,
  UnitWithRelations,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DealsPage() {
  const supabase = createClient();

  const [dealsRes, leadsRes, unitsRes, agentsRes] = await Promise.all([
    supabase
      .from("deals")
      .select(
        "*, lead:leads(id, name, phone, source, campaign_name), unit:units(id, unit_no, bhk), agent:agents(id, name, phone), milestones:deal_milestones(*)"
      )
      .order("closed_at", { ascending: false }),
    supabase
      .from("leads")
      .select("id, name, project_interest, budget_max, budget_min, assigned_to")
      .order("created_at", { ascending: false }),
    supabase
      .from("units")
      .select(
        "*, project:projects(id, name, slug, location), tower:towers(id, name, total_floors)"
      )
      .order("unit_no"),
    supabase.from("agents").select("*").eq("is_active", true).order("name"),
  ]);

  return (
    <DealsClient
      initialDeals={(dealsRes.data as DealWithDetails[]) ?? []}
      leads={
        (leadsRes.data as Pick<
          Lead,
          | "id"
          | "name"
          | "project_interest"
          | "budget_max"
          | "budget_min"
          | "assigned_to"
        >[]) ?? []
      }
      units={(unitsRes.data as UnitWithRelations[]) ?? []}
      agents={(agentsRes.data as Agent[]) ?? []}
    />
  );
}
