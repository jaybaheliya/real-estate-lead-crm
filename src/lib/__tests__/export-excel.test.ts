import test from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import {
  buildFullCrmWorkbook,
  buildLeadsWorkbook,
  buildMetaCampaignsWorkbook,
} from "../export-excel";
import type { LeadWithAgent } from "@/types/database";

const sampleLead: LeadWithAgent = {
  id: "lead-1",
  name: "Aarav Sharma",
  phone: "+919820101001",
  email: "aarav@example.com",
  source: "Meta",
  campaign_name: "Worli Luxury",
  ad_name: "Sky Deck",
  form_name: "Worli Form",
  project_interest: "Lodha Park",
  budget_min: 40000000,
  budget_max: 55000000,
  bhk: "3 BHK",
  location_pref: "Worli",
  status: "negotiation",
  assigned_to: "ag-1",
  next_followup_at: null,
  notes: "Sea facing",
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
  agent: { id: "ag-1", name: "Rohan Deshmukh", phone: "+919820110001", role: "Advisor" },
};

test("buildLeadsWorkbook produces a valid xlsx buffer", () => {
  const wb = buildLeadsWorkbook([sampleLead]);
  assert.deepEqual(wb.SheetNames, ["Leads"]);
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  const parsed = XLSX.read(buf, { type: "buffer" });
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(parsed.Sheets["Leads"]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].Name, "Aarav Sharma");
  assert.equal(rows[0].Phone, "+919820101001");
  assert.equal(rows[0]["Assigned Agent"], "Rohan Deshmukh");
});

test("buildMetaCampaignsWorkbook calculates CPL", () => {
  const wb = buildMetaCampaignsWorkbook([
    { campaign_id: "c1", campaign_name: "Powai", spend: 6000, leads: 3 },
  ]);
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets["Meta Campaigns"]
  );
  assert.equal(rows[0]["Cost Per Lead (INR)"], 2000);
});

test("buildFullCrmWorkbook includes all 5 sheets", () => {
  const wb = buildFullCrmWorkbook({
    leads: [sampleLead],
    activities: [
      {
        id: "act-1",
        lead_id: "lead-1",
        lead_name: "Aarav Sharma",
        lead_phone: "+919820101001",
        type: "call",
        content: "Called buyer",
        created_at: "2026-12-01T11:00:00Z",
        created_by: "Rohan",
      },
    ],
    agents: [
      {
        id: "ag-1",
        name: "Rohan Deshmukh",
        phone: "+919820110001",
        role: "Senior Advisor",
        email: "rohan@propflow.in",
        is_active: true,
        created_at: "2026-12-01T00:00:00Z",
      },
    ],
    campaignStats: [],
    templates: [],
  });
  assert.deepEqual(wb.SheetNames, [
    "Leads",
    "Activities",
    "Agents",
    "Meta Campaign Stats",
    "WhatsApp Templates",
  ]);
});
