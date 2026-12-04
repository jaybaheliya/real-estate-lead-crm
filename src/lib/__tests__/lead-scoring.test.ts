import test from "node:test";
import assert from "node:assert/strict";
import { computeLeadScore, isNoContactIn48Hours } from "../lead-scoring";

test("computeLeadScore rates engaged lead with visit and inventory match as Hot", () => {
  const now = Date.now();
  const res = computeLeadScore({
    lead: {
      source: "Walk-in",
      status: "negotiation",
      budget_min: 18_000_000,
      budget_max: 24_000_000,
      bhk: "2 BHK",
      created_at: new Date(now - 2 * 3600_000).toISOString(),
      last_contacted_at: null,
    },
    activities: [
      {
        type: "call",
        created_at: new Date(now - 90 * 60_000).toISOString(),
      },
      {
        type: "visit",
        created_at: new Date(now - 30 * 60_000).toISOString(),
      },
    ],
    units: [{ price: 21_000_000, bhk: "2 BHK", status: "available" }],
    visits: [{ status: "done" }],
    nowMs: now,
  });

  assert.ok(res.score >= 85);
  assert.equal(res.tier, "Hot");
});

test("isNoContactIn48Hours flags stale active leads and ignores won/lost", () => {
  const now = Date.now();
  assert.equal(
    isNoContactIn48Hours(
      {
        status: "new",
        created_at: new Date(now - 50 * 3600_000).toISOString(),
        last_contacted_at: null,
      },
      now
    ),
    true
  );
  assert.equal(
    isNoContactIn48Hours(
      {
        status: "won",
        created_at: new Date(now - 80 * 3600_000).toISOString(),
        last_contacted_at: null,
      },
      now
    ),
    false
  );
});
