import test from "node:test";
import assert from "node:assert/strict";
import { findDuplicateAgent, validateAgentInput } from "../agents";

test("validateAgentInput normalizes phone and lowercases email", () => {
  const res = validateAgentInput({
    name: "  Rohan Mehta ",
    phone: "09820112233",
    role: "Senior Advisor",
    email: "Rohan@PropFlow.in",
  });
  assert.equal(res.valid, true);
  assert.equal(res.data?.phone, "+919820112233");
  assert.equal(res.data?.email, "rohan@propflow.in");
});

test("findDuplicateAgent catches duplicate phone or email", () => {
  const existing = [
    { id: "a1", phone: "+919820112233", email: "rohan@propflow.in" },
  ];
  assert.ok(
    findDuplicateAgent(existing, {
      phone: "+919820112233",
      email: "other@propflow.in",
    })
  );
  assert.ok(
    findDuplicateAgent(existing, {
      phone: "+919820999999",
      email: "ROHAN@propflow.in",
    })
  );
  assert.equal(
    findDuplicateAgent(
      existing,
      { phone: "+919820112233", email: "rohan@propflow.in" },
      "a1"
    ),
    null
  );
});
