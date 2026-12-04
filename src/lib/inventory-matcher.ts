import type { Lead, UnitWithRelations } from "@/types/database";

export interface MatchedUnitResult {
  unit: UnitWithRelations;
  matchScore: number;
  reasons: string[];
}

export function findMatchingUnits(
  lead: Pick<
    Lead,
    "budget_min" | "budget_max" | "bhk" | "project_interest" | "location_pref"
  >,
  units: UnitWithRelations[],
  limit = 6
): MatchedUnitResult[] {
  const available = units.filter((u) => u.status === "available");
  const leadBhk = lead.bhk?.trim().toLowerCase() || "";
  const leadProj = lead.project_interest?.trim().toLowerCase() || "";
  const leadLoc = lead.location_pref?.trim().toLowerCase() || "";
  const minBudget = lead.budget_min || 0;
  const maxBudget = lead.budget_max || 0;

  const scored: MatchedUnitResult[] = [];

  for (const unit of available) {
    let score = 0;
    const reasons: string[] = [];

    const unitProj = unit.project?.name.toLowerCase() || "";
    const unitLoc = unit.project?.location.toLowerCase() || "";

    if (leadProj && unitProj && (unitProj.includes(leadProj) || leadProj.includes(unitProj))) {
      score += 40;
      reasons.push("Project Match");
    }

    if (leadLoc && unitLoc && (unitLoc.includes(leadLoc) || leadLoc.includes(unitLoc))) {
      score += 15;
      reasons.push("Location Match");
    }

    if (leadBhk && unit.bhk.toLowerCase() === leadBhk) {
      score += 25;
      reasons.push(`${unit.bhk} Match`);
    }

    if (minBudget > 0 || maxBudget > 0) {
      const low = minBudget > 0 ? minBudget * 0.85 : 0;
      const high = maxBudget > 0 ? maxBudget * 1.15 : Infinity;
      if (unit.price >= (minBudget || 0) && unit.price <= (maxBudget || Infinity)) {
        score += 30;
        reasons.push("Exact Budget");
      } else if (unit.price >= low && unit.price <= high) {
        score += 15;
        reasons.push("Near Budget");
      }
    }

    if (score > 0) {
      scored.push({ unit, matchScore: score, reasons });
    }
  }

  return scored
    .sort((a, b) => b.matchScore - a.matchScore || a.unit.price - b.unit.price)
    .slice(0, limit);
}
