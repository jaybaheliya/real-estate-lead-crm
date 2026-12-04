import test from "node:test";
import assert from "node:assert/strict";
import {
  extractLeadCountFromActions,
  formatAdAccountId,
  mapMetaLeadToCrm,
} from "../meta-mapper";

test("mapMetaLeadToCrm maps Meta Graph leadgen field_data", () => {
  const mapped = mapMetaLeadToCrm({
    id: "12345",
    campaign_name: "Bandra Luxury 3BHK",
    ad_name: "Sea View Carousel",
    form_name: "Bandra Enquiry Form",
    field_data: [
      { name: "full_name", values: ["Riya Malhotra"] },
      { name: "phone_number", values: ["+91 98209 87654"] },
      { name: "email", values: ["riya@example.com"] },
      { name: "bhk", values: ["3 BHK"] },
      { name: "budget", values: ["3.5 Cr"] },
      { name: "preferred_location", values: ["Bandra West"] },
    ],
  });

  assert.ok(mapped);
  assert.equal(mapped.name, "Riya Malhotra");
  assert.equal(mapped.phone, "+919820987654");
  assert.equal(mapped.source, "Meta");
  assert.equal(mapped.bhk, "3 BHK");
  assert.equal(mapped.budget_min, 35000000);
  assert.equal(mapped.location_pref, "Bandra West");
});

test("extractLeadCountFromActions and formatAdAccountId", () => {
  assert.equal(
    extractLeadCountFromActions([
      { action_type: "link_click", value: "40" },
      { action_type: "lead", value: "12" },
    ]),
    12
  );
  assert.equal(formatAdAccountId("123456789"), "act_123456789");
  assert.equal(formatAdAccountId("act_123456789"), "act_123456789");
});
