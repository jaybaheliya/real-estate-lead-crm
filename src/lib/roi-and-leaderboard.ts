import type {
  Activity,
  Agent,
  Deal,
  Lead,
  MetaCampaignStat,
  SiteVisit,
} from "@/types/database";

export interface MetaCampaignRoiRow {
  campaignId: string;
  campaignName: string;
  spend: number;
  leads: number;
  cpl: number | null;
  siteVisits: number;
  bookings: number;
  cpv: number | null;
  cpb: number | null;
  rating: "best" | "worst" | "normal";
}

export function computeMetaCampaignRoi(params: {
  stats: MetaCampaignStat[];
  leads: Pick<Lead, "id" | "campaign_name" | "status">[];
  visits: Pick<SiteVisit, "lead_id" | "status">[];
  deals: Pick<Deal, "lead_id">[];
}): {
  rows: MetaCampaignRoiRow[];
  bestCampaign: string | null;
  worstCampaign: string | null;
} {
  const map = new Map<
    string,
    {
      campaignId: string;
      campaignName: string;
      spend: number;
      statLeads: number;
      crmLeadIds: Set<string>;
      visitLeadIds: Set<string>;
      bookingLeadIds: Set<string>;
    }
  >();

  const ensure = (name: string, id = name) => {
    const key = name.trim();
    if (!map.has(key)) {
      map.set(key, {
        campaignId: id,
        campaignName: key,
        spend: 0,
        statLeads: 0,
        crmLeadIds: new Set(),
        visitLeadIds: new Set(),
        bookingLeadIds: new Set(),
      });
    }
    return map.get(key)!;
  };

  for (const s of params.stats) {
    if (!s.campaign_name?.trim()) continue;
    const row = ensure(s.campaign_name, s.campaign_id);
    row.spend += Number(s.spend || 0);
    row.statLeads += Number(s.leads_count || 0);
  }

  const leadToCampaign = new Map<string, string>();
  for (const l of params.leads) {
    const cmp = l.campaign_name?.trim();
    if (!cmp) continue;
    leadToCampaign.set(l.id, cmp);
    const row = ensure(cmp);
    row.crmLeadIds.add(l.id);
    if (
      l.status === "site_visit" ||
      l.status === "negotiation" ||
      l.status === "won"
    ) {
      row.visitLeadIds.add(l.id);
    }
    if (l.status === "won") {
      row.bookingLeadIds.add(l.id);
    }
  }

  for (const v of params.visits) {
    const cmp = leadToCampaign.get(v.lead_id);
    if (!cmp) continue;
    if (v.status === "done" || v.status === "scheduled") {
      ensure(cmp).visitLeadIds.add(v.lead_id);
    }
  }

  for (const d of params.deals) {
    const cmp = leadToCampaign.get(d.lead_id);
    if (!cmp) continue;
    ensure(cmp).bookingLeadIds.add(d.lead_id);
  }

  const rows: MetaCampaignRoiRow[] = Array.from(map.values())
    .map((r) => {
      const leads = Math.max(r.crmLeadIds.size, r.statLeads);
      const siteVisits = r.visitLeadIds.size;
      const bookings = r.bookingLeadIds.size;
      const spend = Math.round(r.spend);
      return {
        campaignId: r.campaignId,
        campaignName: r.campaignName,
        spend,
        leads,
        cpl: leads > 0 && spend > 0 ? Math.round(spend / leads) : null,
        siteVisits,
        bookings,
        cpv: siteVisits > 0 && spend > 0 ? Math.round(spend / siteVisits) : null,
        cpb: bookings > 0 && spend > 0 ? Math.round(spend / bookings) : null,
        rating: "normal" as const,
      };
    })
    .sort((a, b) => b.spend - a.spend || b.leads - a.leads);

  const scored = rows.filter((r) => r.spend > 0 && (r.cpb !== null || r.cpl !== null));
  let bestCampaign: string | null = null;
  let worstCampaign: string | null = null;

  if (scored.length >= 2) {
    const sortedBest = [...scored].sort((a, b) => {
      if (a.bookings > 0 && b.bookings === 0) return -1;
      if (b.bookings > 0 && a.bookings === 0) return 1;
      if (a.cpb !== null && b.cpb !== null) return a.cpb - b.cpb;
      return (a.cpl ?? Infinity) - (b.cpl ?? Infinity);
    });
    bestCampaign = sortedBest[0].campaignName;
    worstCampaign = sortedBest[sortedBest.length - 1].campaignName;

    rows.forEach((r) => {
      if (r.campaignName === bestCampaign) r.rating = "best";
      else if (r.campaignName === worstCampaign) r.rating = "worst";
    });
  }

  return { rows, bestCampaign, worstCampaign };
}

export interface AgentLeaderboardRow {
  agentId: string;
  agentName: string;
  role: string;
  calls: number;
  visits: number;
  dealsWon: number;
  revenue: number;
  commission: number;
}

export function computeAgentLeaderboard(params: {
  agents: Agent[];
  leads: Pick<Lead, "id" | "assigned_to">[];
  activities: Pick<Activity, "lead_id" | "type" | "created_at" | "created_by">[];
  visits: Pick<SiteVisit, "agent_id" | "status" | "scheduled_at">[];
  deals: Pick<Deal, "agent_id" | "final_price" | "commission_amount" | "closed_at">[];
  period: "week" | "month";
  nowMs?: number;
}): AgentLeaderboardRow[] {
  const now = params.nowMs ?? Date.now();
  const cutoffMs = now - (params.period === "week" ? 7 : 30) * 86_400_000;

  const leadOwnerMap = new Map<string, string>();
  params.leads.forEach((l) => {
    if (l.assigned_to) leadOwnerMap.set(l.id, l.assigned_to);
  });

  const rows = new Map<string, AgentLeaderboardRow>();
  params.agents.forEach((a) => {
    rows.set(a.id, {
      agentId: a.id,
      agentName: a.name,
      role: a.role,
      calls: 0,
      visits: 0,
      dealsWon: 0,
      revenue: 0,
      commission: 0,
    });
  });

  for (const act of params.activities) {
    if (new Date(act.created_at).getTime() < cutoffMs) continue;
    if (act.type !== "call") continue;
    const byAgent = params.agents.find(
      (a) =>
        act.created_by &&
        act.created_by.toLowerCase().includes(a.name.toLowerCase())
    );
    const agentId = byAgent?.id || leadOwnerMap.get(act.lead_id);
    if (agentId && rows.has(agentId)) {
      rows.get(agentId)!.calls += 1;
    }
  }

  for (const v of params.visits) {
    if (new Date(v.scheduled_at).getTime() < cutoffMs) continue;
    if (v.status === "no-show") continue;
    if (v.agent_id && rows.has(v.agent_id)) {
      rows.get(v.agent_id)!.visits += 1;
    }
  }

  for (const d of params.deals) {
    if (new Date(d.closed_at).getTime() < cutoffMs) continue;
    if (d.agent_id && rows.has(d.agent_id)) {
      const r = rows.get(d.agent_id)!;
      r.dealsWon += 1;
      r.revenue += Number(d.final_price || 0);
      r.commission += Number(d.commission_amount || 0);
    }
  }

  return Array.from(rows.values()).sort(
    (a, b) =>
      b.revenue - a.revenue ||
      b.dealsWon - a.dealsWon ||
      b.visits + b.calls - (a.visits + a.calls)
  );
}
