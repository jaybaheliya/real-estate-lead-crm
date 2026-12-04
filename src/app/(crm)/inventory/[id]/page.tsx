import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UnitDetailClient } from "@/components/inventory/unit-detail-client";
import type { LeadWithAgent, UnitWithRelations } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function UnitDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createClient();

  const { data: unitData, error } = await supabase
    .from("units")
    .select(
      "*, project:projects(id, name, slug, location), tower:towers(id, name, total_floors)"
    )
    .eq("id", params.id)
    .single();

  if (error || !unitData) {
    notFound();
  }

  const unit = unitData as UnitWithRelations;

  const { data: leadsData } = await supabase
    .from("leads")
    .select("*, agent:agents(id, name, phone, role)")
    .not("status", "in", "(won,lost)")
    .order("score", { ascending: false })
    .limit(60);

  const matchingLeads = ((leadsData as LeadWithAgent[]) ?? []).filter((l) => {
    const bhkMatch = !l.bhk || l.bhk.toLowerCase() === unit.bhk.toLowerCase();
    const min = l.budget_min ? l.budget_min * 0.85 : 0;
    const max = l.budget_max ? l.budget_max * 1.15 : Infinity;
    const budgetMatch =
      (!l.budget_min && !l.budget_max) ||
      (unit.price >= min && unit.price <= max);
    return bhkMatch && budgetMatch;
  });

  return (
    <UnitDetailClient
      initialUnit={unit}
      matchingLeads={matchingLeads.slice(0, 12)}
    />
  );
}
