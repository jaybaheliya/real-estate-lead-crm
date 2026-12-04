import type {
  Activity,
  Agent,
  Deal,
  Lead,
  SiteVisit,
} from "@/types/database";

export interface AgentActivityItem {
  id: string;
  agentId: string | null;
  agentName: string;
  leadId: string;
  leadName: string;
  type: Activity["type"];
  content: string;
  createdAt: string;
}

export interface AgentPerformanceSummary {
  agent: Agent;
  assignedLeads: number;
  hotLeads: number;
  callsCount: number;
  whatsappCount: number;
  visitsDone: number;
  visitsScheduled: number;
  dealsWon: number;
  revenue: number;
  commission: number;
  lastActivityAt: string | null;
  recentActivities: AgentActivityItem[];
}

export function buildAgentTrackingSummaries(params: {
  agents: Agent[];
  leads: Pick<
    Lead,
    "id" | "name" | "assigned_to" | "status" | "score_tier" | "score"
  >[];
  activities: Pick<
    Activity,
    "id" | "lead_id" | "type" | "content" | "created_at" | "created_by"
  >[];
  visits: Pick<SiteVisit, "id" | "lead_id" | "agent_id" | "status" | "scheduled_at">[];
  deals: Pick<
    Deal,
    "id" | "agent_id" | "final_price" | "commission_amount" | "closed_at"
  >[];
}): {
  summaries: AgentPerformanceSummary[];
  feed: AgentActivityItem[];
} {
  const leadMap = new Map(params.leads.map((l) => [l.id, l]));
  const agentById = new Map(params.agents.map((a) => [a.id, a]));

  const summaryMap = new Map<string, AgentPerformanceSummary>();
  for (const agent of params.agents) {
    summaryMap.set(agent.id, {
      agent,
      assignedLeads: 0,
      hotLeads: 0,
      callsCount: 0,
      whatsappCount: 0,
      visitsDone: 0,
      visitsScheduled: 0,
      dealsWon: 0,
      revenue: 0,
      commission: 0,
      lastActivityAt: null,
      recentActivities: [],
    });
  }

  for (const lead of params.leads) {
    if (!lead.assigned_to) continue;
    const row = summaryMap.get(lead.assigned_to);
    if (!row) continue;
    row.assignedLeads += 1;
    if (lead.score_tier === "Hot" || (lead.score ?? 0) >= 70) {
      row.hotLeads += 1;
    }
  }

  for (const v of params.visits) {
    if (!v.agent_id) continue;
    const row = summaryMap.get(v.agent_id);
    if (!row) continue;
    if (v.status === "done") row.visitsDone += 1;
    else if (v.status === "scheduled") row.visitsScheduled += 1;
  }

  for (const d of params.deals) {
    if (!d.agent_id) continue;
    const row = summaryMap.get(d.agent_id);
    if (!row) continue;
    row.dealsWon += 1;
    row.revenue += Number(d.final_price || 0);
    row.commission += Number(d.commission_amount || 0);
  }

  const sortedActs = [...params.activities].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const feed: AgentActivityItem[] = [];

  for (const act of sortedActs) {
    const lead = leadMap.get(act.lead_id);
    const matchedAgent =
      params.agents.find(
        (a) =>
          act.created_by &&
          act.created_by.toLowerCase().includes(a.name.toLowerCase())
      ) || (lead?.assigned_to ? agentById.get(lead.assigned_to) : undefined);

    const item: AgentActivityItem = {
      id: act.id,
      agentId: matchedAgent?.id ?? null,
      agentName: matchedAgent?.name || act.created_by || "System",
      leadId: act.lead_id,
      leadName: lead?.name || "Lead",
      type: act.type,
      content: act.content,
      createdAt: act.created_at,
    };
    feed.push(item);

    if (matchedAgent) {
      const row = summaryMap.get(matchedAgent.id);
      if (row) {
        if (act.type === "call") row.callsCount += 1;
        if (act.type === "whatsapp") row.whatsappCount += 1;
        if (!row.lastActivityAt) row.lastActivityAt = act.created_at;
        if (row.recentActivities.length < 8) {
          row.recentActivities.push(item);
        }
      }
    }
  }

  const summaries = Array.from(summaryMap.values()).sort(
    (a, b) =>
      b.revenue - a.revenue ||
      b.dealsWon - a.dealsWon ||
      b.callsCount + b.visitsDone - (a.callsCount + a.visitsDone)
  );

  return { summaries, feed };
}
