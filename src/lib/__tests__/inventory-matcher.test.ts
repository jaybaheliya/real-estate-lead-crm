import test from "node:test";
import assert from "node:assert/strict";
import { findMatchingUnits } from "../inventory-matcher";
import type { UnitWithRelations } from "@/types/database";

const mkUnit = (overrides: Partial<UnitWithRelations>): UnitWithRelations => ({
  id: "u1",
  project_id: "p1",
  tower_id: "t1",
  unit_no: "A-1201",
  floor: 12,
  bhk: "3 BHK",
  carpet_area: 1150,
  builtup_area: 1320,
  super_builtup_area: 1500,
  price: 45_000_000,
  facing: "Sea View",
  status: "available",
  notes: null,
  created_at: "2026-12-01T00:00:00Z",
  project: { id: "p1", name: "Lodha Park Trump Tower", slug: "lodha-park", location: "Worli" },
  tower: { id: "t1", name: "Tower A", total_floors: 40 },
  ...overrides,
});

test("findMatchingUnits prioritizes project, bhk, and exact budget and ignores sold", () => {
  const units = [
    mkUnit({ id: "sold-1", status: "sold" }),
    mkUnit({ id: "match-1", unit_no: "A-1202", price: 46_000_000 }),
    mkUnit({
      id: "other-1",
      unit_no: "B-201",
      bhk: "2 BHK",
      price: 18_000_000,
      project: { id: "p2", name: "Hiranandani Gardens", slug: "hiranandani", location: "Powai" },
    }),
  ];

  const matches = findMatchingUnits(
    {
      budget_min: 40_000_000,
      budget_max: 55_000_000,
      bhk: "3 BHK",
      project_interest: "Lodha Park",
      location_pref: "Worli",
    },
    units
  );

  assert.equal(matches.length, 1);
  assert.equal(matches[0].unit.id, "match-1");
  assert.ok(matches[0].reasons.includes("Project Match"));
  assert.ok(matches[0].reasons.includes("Exact Budget"));
});
