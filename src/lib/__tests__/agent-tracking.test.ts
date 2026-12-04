import test from "node:test";
import assert from "node:assert/strict";
import { buildAgentTrackingSummaries } from "../agent-tracking";

test("buildAgentTrackingSummaries tracks calls, visits, deals, and recent activities per agent", () => {
  const { summaries, feed } = buildAgentTrackingSummaries({
    agents: [
      {
        id: "a1",
        name: "Rohan Deshmukh",
        phone: "+919820110001",
        role: "Senior Advisor",
        email: "rohan@propflow.in",
        is_active: true,
        created_at: "2026-12-01T00:00:00Z",
      },
      {
        id: "a2",
        name: "Ananya Kapoor",
        phone: "+919820110002",
        role: "Sales Manager",
        email: "ananya@propflow.in",
        is_active: true,
        created_at: "2026-12-01T00:00:00Z",
      },
    ],
    leads: [
      {
        id: "l1",
        name: "Aarav Sharma",
        assigned_to: "a1",
        status: "won",
        score_tier: "Hot",
        score: 85,
      },
    ],
    activities: [
      {
        id: "act1",
        lead_id: "l1",
        type: "call",
        content: "Discussed floor plan",
        created_at: "2026-12-04T10:00:00Z",
        created_by: "Rohan Deshmukh",
      },
    ],
    visits: [
      {
        id: "v1",
        lead_id: "l1",
        agent_id: "a1",
        status: "done",
        scheduled_at: "2026-12-04T12:00:00Z",
      },
    ],
    deals: [
      {
        id: "d1",
        agent_id: "a1",
        final_price: 45_000_000,
        commission_amount: 900_000,
        closed_at: "2026-12-04",
      },
    ],
  });

  assert.equal(summaries[0].agent.id, "a1");
  assert.equal(summaries[0].assignedLeads, 1);
  assert.equal(summaries[0].hotLeads, 1);
  assert.equal(summaries[0].callsCount, 1);
  assert.equal(summaries[0].visitsDone, 1);
  assert.equal(summaries[0].dealsWon, 1);
  assert.equal(summaries[0].revenue, 45_000_000);
  assert.equal(feed.length, 1);
  assert.equal(feed[0].agentName, "Rohan Deshmukh");
});
