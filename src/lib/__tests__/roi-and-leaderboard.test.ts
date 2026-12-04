import test from "node:test";
import assert from "node:assert/strict";
import {
  computeAgentLeaderboard,
  computeMetaCampaignRoi,
} from "../roi-and-leaderboard";

test("computeMetaCampaignRoi computes CPL, CPV, CPB and best/worst campaigns", () => {
  const { rows, bestCampaign, worstCampaign } = computeMetaCampaignRoi({
    stats: [
      {
        id: "1",
        meta_account_id: "m1",
        campaign_id: "c1",
        campaign_name: "Worli Luxury",
        spend: 20000,
        leads_count: 10,
        date: "2026-12-01",
      },
      {
        id: "2",
        meta_account_id: "m1",
        campaign_id: "c2",
        campaign_name: "Thane Expo",
        spend: 30000,
        leads_count: 5,
        date: "2026-12-01",
      },
    ],
    leads: [
      { id: "l1", campaign_name: "Worli Luxury", status: "won" },
      { id: "l2", campaign_name: "Worli Luxury", status: "site_visit" },
      { id: "l3", campaign_name: "Thane Expo", status: "new" },
    ],
    visits: [{ lead_id: "l1", status: "done" }],
    deals: [{ lead_id: "l1" }],
  });

  assert.equal(bestCampaign, "Worli Luxury");
  assert.equal(worstCampaign, "Thane Expo");
  const worli = rows.find((r) => r.campaignName === "Worli Luxury")!;
  assert.equal(worli.cpl, 2000);
  assert.equal(worli.cpv, 10000);
  assert.equal(worli.cpb, 20000);
});

test("computeAgentLeaderboard ranks agents by revenue and deals", () => {
  const now = Date.now();
  const board = computeAgentLeaderboard({
    agents: [
      {
        id: "a1",
        name: "Rohan",
        phone: "+919820110001",
        role: "Advisor",
        email: null,
        is_active: true,
        created_at: new Date(now).toISOString(),
      },
      {
        id: "a2",
        name: "Ananya",
        phone: "+919820110002",
        role: "Manager",
        email: null,
        is_active: true,
        created_at: new Date(now).toISOString(),
      },
    ],
    leads: [{ id: "l1", assigned_to: "a1" }],
    activities: [
      {
        lead_id: "l1",
        type: "call",
        created_at: new Date(now - 3600_000).toISOString(),
        created_by: "Rohan",
      },
    ],
    visits: [
      {
        agent_id: "a1",
        status: "done",
        scheduled_at: new Date(now - 3600_000).toISOString(),
      },
    ],
    deals: [
      {
        agent_id: "a2",
        final_price: 40_000_000,
        commission_amount: 800_000,
        closed_at: new Date(now - 86_400_000).toISOString().slice(0, 10),
      },
    ],
    period: "week",
    nowMs: now,
  });

  assert.equal(board[0].agentName, "Ananya");
  assert.equal(board[0].revenue, 40_000_000);
  assert.equal(board[1].agentName, "Rohan");
  assert.equal(board[1].calls, 1);
  assert.equal(board[1].visits, 1);
});
