import { format, subDays, startOfDay, isToday, parseISO } from "date-fns";
import type { LeadWithAgent, MetaCampaignStat } from "@/types/database";

export interface DashboardKPIs {
  totalLeads: number;
  todaysLeads: number;
  siteVisits: number;
  wonLeads: number;
  conversionRate: number;
}

export interface LeadsPerDayPoint {
  date: string;
  label: string;
  leads: number;
}

export interface CampaignPerformancePoint {
  campaign: string;
  leads: number;
  spend: number;
  cpl: number | null;
}

export interface SourcePiePoint {
  name: string;
  value: number;
}

export function computeDashboardKPIs(leads: LeadWithAgent[]): DashboardKPIs {
  const totalLeads = leads.length;
  const todaysLeads = leads.filter((l) => {
    try {
      return isToday(parseISO(l.created_at));
    } catch {
      return false;
    }
  }).length;

  const siteVisits = leads.filter((l) => l.status === "site_visit").length;
  const wonLeads = leads.filter((l) => l.status === "won").length;
  const conversionRate =
    totalLeads > 0 ? Number(((wonLeads / totalLeads) * 100).toFixed(1)) : 0;

  return {
    totalLeads,
    todaysLeads,
    siteVisits,
    wonLeads,
    conversionRate,
  };
}

export function computeLeadsPerDay(
  leads: LeadWithAgent[],
  days = 14
): LeadsPerDayPoint[] {
  const map = new Map<string, number>();
  const today = startOfDay(new Date());

  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(today, i);
    const key = format(d, "yyyy-MM-dd");
    map.set(key, 0);
  }

  for (const lead of leads) {
    try {
      const key = format(parseISO(lead.created_at), "yyyy-MM-dd");
      if (map.has(key)) {
        map.set(key, (map.get(key) || 0) + 1);
      }
    } catch {
      // ignore invalid date
    }
  }

  return Array.from(map.entries()).map(([date, count]) => ({
    date,
    label: format(parseISO(date), "dd MMM"),
    leads: count,
  }));
}

export function computeCampaignPerformance(
  leads: LeadWithAgent[],
  stats: MetaCampaignStat[]
): CampaignPerformancePoint[] {
  const map = new Map<string, { leads: number; spend: number; statsLeads: number }>();

  for (const lead of leads) {
    const campaign = lead.campaign_name?.trim();
    if (!campaign) continue;
    const cur = map.get(campaign) || { leads: 0, spend: 0, statsLeads: 0 };
    cur.leads += 1;
    map.set(campaign, cur);
  }

  for (const stat of stats) {
    const campaign = stat.campaign_name?.trim();
    if (!campaign) continue;
    const cur = map.get(campaign) || { leads: 0, spend: 0, statsLeads: 0 };
    cur.spend += Number(stat.spend || 0);
    cur.statsLeads += Number(stat.leads_count || 0);
    map.set(campaign, cur);
  }

  return Array.from(map.entries())
    .map(([campaign, v]) => {
      const effectiveLeads = Math.max(v.leads, v.statsLeads);
      const cpl =
        v.spend > 0 && effectiveLeads > 0
          ? Math.round(v.spend / effectiveLeads)
          : null;
      return {
        campaign,
        leads: effectiveLeads,
        spend: Math.round(v.spend),
        cpl,
      };
    })
    .sort((a, b) => b.leads - a.leads)
    .slice(0, 7);
}

export function computeSourceDistribution(leads: LeadWithAgent[]): SourcePiePoint[] {
  const counts = new Map<string, number>();
  for (const lead of leads) {
    counts.set(lead.source, (counts.get(lead.source) || 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, value]) => ({
    name,
    value,
  }));
}

export function getFollowupsDueTodayOrOverdue(
  leads: LeadWithAgent[]
): LeadWithAgent[] {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  return leads
    .filter((l) => {
      if (!l.next_followup_at) return false;
      if (l.status === "won" || l.status === "lost") return false;
      return new Date(l.next_followup_at).getTime() <= endOfToday.getTime();
    })
    .sort(
      (a, b) =>
        new Date(a.next_followup_at!).getTime() -
        new Date(b.next_followup_at!).getTime()
    );
}
