import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Activity,
  Lead,
  ScoreTier,
  SiteVisit,
  Unit,
} from "@/types/database";

export interface LeadScoreBreakdown {
  score: number;
  tier: ScoreTier;
  lastContactedAt: string | null;
  factors: {
    budgetMatch: number;
    responseSpeed: number;
    siteVisits: number;
    sourceQuality: number;
    recency: number;
  };
}

const SOURCE_POINTS: Record<string, number> = {
  "Walk-in": 15,
  Website: 14,
  Meta: 12,
  Manual: 10,
  Excel: 8,
};

export function computeLeadScore(params: {
  lead: Pick<
    Lead,
    | "source"
    | "status"
    | "budget_min"
    | "budget_max"
    | "bhk"
    | "created_at"
    | "last_contacted_at"
  >;
  activities?: Pick<Activity, "type" | "created_at">[];
  units?: Pick<Unit, "price" | "bhk" | "status">[];
  visits?: Pick<SiteVisit, "status">[];
  nowMs?: number;
}): LeadScoreBreakdown {
  const now = params.nowMs ?? Date.now();
  const activities = params.activities ?? [];
  const units = params.units ?? [];
  const visits = params.visits ?? [];
  const { lead } = params;

  // 1. Budget match with available inventory (0-25)
  let budgetMatch = 0;
  const availableUnits = units.filter((u) => u.status === "available");
  if (lead.budget_min || lead.budget_max) {
    const minB = lead.budget_min ? lead.budget_min * 0.85 : 0;
    const maxB = lead.budget_max ? lead.budget_max * 1.15 : Infinity;
    const exactBoth = availableUnits.some(
      (u) =>
        u.price >= minB &&
        u.price <= maxB &&
        (!lead.bhk || u.bhk.toLowerCase() === lead.bhk.toLowerCase())
    );
    const budgetOnly = availableUnits.some(
      (u) => u.price >= minB && u.price <= maxB
    );
    budgetMatch = exactBoth ? 25 : budgetOnly ? 16 : 6;
  }

  // 2. Response time / speed of first contact (0-20)
  const contactActivities = activities
    .filter(
      (a) => a.type === "call" || a.type === "whatsapp" || a.type === "visit"
    )
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

  const createdMs = new Date(lead.created_at).getTime();
  let responseSpeed = 2;
  if (contactActivities.length > 0) {
    const firstContactMs = new Date(contactActivities[0].created_at).getTime();
    const diffHours = Math.max(0, (firstContactMs - createdMs) / 3_600_000);
    if (diffHours <= 1) responseSpeed = 20;
    else if (diffHours <= 6) responseSpeed = 16;
    else if (diffHours <= 24) responseSpeed = 12;
    else if (diffHours <= 48) responseSpeed = 7;
    else responseSpeed = 4;
  } else if (lead.status !== "new") {
    responseSpeed = 10;
  }

  // 3. Site visits done (0-25)
  const doneVisitsCount = visits.filter((v) => v.status === "done").length;
  const scheduledVisitsCount = visits.filter(
    (v) => v.status === "scheduled"
  ).length;
  const visitActivities = activities.filter((a) => a.type === "visit").length;

  let siteVisits = 0;
  if (
    doneVisitsCount > 0 ||
    visitActivities > 0 ||
    lead.status === "negotiation" ||
    lead.status === "won"
  ) {
    siteVisits = 25;
  } else if (scheduledVisitsCount > 0 || lead.status === "site_visit") {
    siteVisits = 16;
  }

  // 4. Source quality (0-15)
  const sourceQuality = SOURCE_POINTS[lead.source] ?? 8;

  // 5. Recency (0-15)
  const latestTimestamps = [
    createdMs,
    ...activities.map((a) => new Date(a.created_at).getTime()),
  ];
  const latestMs = Math.max(...latestTimestamps);
  const ageDays = Math.max(0, (now - latestMs) / 86_400_000);
  let recency = 1;
  if (ageDays <= 1) recency = 15;
  else if (ageDays <= 3) recency = 12;
  else if (ageDays <= 7) recency = 8;
  else if (ageDays <= 14) recency = 4;

  const rawScore =
    budgetMatch + responseSpeed + siteVisits + sourceQuality + recency;
  const score = Math.min(100, Math.max(0, Math.round(rawScore)));

  const tier: ScoreTier =
    score >= 70 ? "Hot" : score >= 40 ? "Warm" : "Cold";

  const lastContactedAt =
    contactActivities.length > 0
      ? contactActivities[contactActivities.length - 1].created_at
      : lead.last_contacted_at ?? null;

  return {
    score,
    tier,
    lastContactedAt,
    factors: {
      budgetMatch,
      responseSpeed,
      siteVisits,
      sourceQuality,
      recency,
    },
  };
}

export function isNoContactIn48Hours(
  lead: Pick<Lead, "status" | "created_at" | "last_contacted_at">,
  nowMs = Date.now()
): boolean {
  if (lead.status === "won" || lead.status === "lost") return false;
  const refIso = lead.last_contacted_at || lead.created_at;
  if (!refIso) return false;
  const diffMs = nowMs - new Date(refIso).getTime();
  return diffMs > 48 * 3_600_000;
}

export async function recalculateAndSaveLeadScore(
  supabase: SupabaseClient,
  leadId: string
): Promise<LeadScoreBreakdown | null> {
  const [leadRes, actRes, unitRes, visitRes] = await Promise.all([
    supabase.from("leads").select("*").eq("id", leadId).single(),
    supabase
      .from("activities")
      .select("type, created_at")
      .eq("lead_id", leadId),
    supabase
      .from("units")
      .select("price, bhk, status")
      .eq("status", "available"),
    supabase.from("site_visits").select("status").eq("lead_id", leadId),
  ]);

  if (leadRes.error || !leadRes.data) return null;

  const breakdown = computeLeadScore({
    lead: leadRes.data as Lead,
    activities: (actRes.data as Pick<Activity, "type" | "created_at">[]) ?? [],
    units: (unitRes.data as Pick<Unit, "price" | "bhk" | "status">[]) ?? [],
    visits: (visitRes.data as Pick<SiteVisit, "status">[]) ?? [],
  });

  await supabase
    .from("leads")
    .update({
      score: breakdown.score,
      score_tier: breakdown.tier,
      last_contacted_at: breakdown.lastContactedAt,
    })
    .eq("id", leadId);

  return breakdown;
}
