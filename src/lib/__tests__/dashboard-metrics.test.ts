import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCampaignPerformance,
  computeDashboardKPIs,
  computeSourceDistribution,
} from "../dashboard-metrics";
import type { LeadWithAgent, MetaCampaignStat } from "@/types/database";

const mockLead = (overrides: Partial<LeadWithAgent>): LeadWithAgent => ({
  id: "1",
  name: "Test",
  phone: "+919876543210",
  email: null,
  source: "Meta",
  campaign_name: null,
  ad_name: null,
  form_name: null,
  project_interest: null,
  budget_min: null,
  budget_max: null,
  bhk: null,
  location_pref: null,
  status: "new",
  assigned_to: null,
  next_followup_at: null,
  notes: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

test("computeDashboardKPIs calculates conversion rate and counts", () => {
  const leads = [
    mockLead({ id: "1", status: "won" }),
    mockLead({ id: "2", status: "site_visit" }),
    mockLead({ id: "3", status: "new" }),
    mockLead({ id: "4", status: "won", created_at: "2024-01-01T00:00:00Z" }),
  ];
  const kpis = computeDashboardKPIs(leads);
  assert.equal(kpis.totalLeads, 4);
  assert.equal(kpis.todaysLeads, 3);
  assert.equal(kpis.siteVisits, 1);
  assert.equal(kpis.wonLeads, 2);
  assert.equal(kpis.conversionRate, 50);
});

test("computeCampaignPerformance merges CRM leads and Meta spend for CPL", () => {
  const leads = [
    mockLead({ id: "1", campaign_name: "Worli Luxury" }),
    mockLead({ id: "2", campaign_name: "Worli Luxury" }),
  ];
  const stats: MetaCampaignStat[] = [
    {
      id: "s1",
      meta_account_id: "m1",
      campaign_id: "c1",
      campaign_name: "Worli Luxury",
      spend: 5000,
      leads_count: 5,
      date: "2026-12-01",
    },
  ];
  const perf = computeCampaignPerformance(leads, stats);
  assert.equal(perf[0].campaign, "Worli Luxury");
  assert.equal(perf[0].leads, 5);
  assert.equal(perf[0].spend, 5000);
  assert.equal(perf[0].cpl, 1000);
});

test("computeSourceDistribution groups by source", () => {
  const leads = [
    mockLead({ source: "Meta" }),
    mockLead({ source: "Meta" }),
    mockLead({ source: "Excel" }),
  ];
  const dist = computeSourceDistribution(leads);
  assert.deepEqual(dist, [
    { name: "Meta", value: 2 },
    { name: "Excel", value: 1 },
  ]);
});
