import test from "node:test";
import assert from "node:assert/strict";
import { autoGuessColumnMapping, transformMappedRows } from "../import-mapper";

test("autoGuessColumnMapping maps typical Indian real estate sheet headers", () => {
  const mapping = autoGuessColumnMapping([
    "Full Name",
    "Mobile Number",
    "Email ID",
    "Project",
    "BHK",
    "Locality",
    "Budget Min",
    "Budget Max",
    "Remarks",
  ]);
  assert.equal(mapping["Full Name"], "name");
  assert.equal(mapping["Mobile Number"], "phone");
  assert.equal(mapping["Email ID"], "email");
  assert.equal(mapping["Project"], "project_interest");
  assert.equal(mapping["BHK"], "bhk");
  assert.equal(mapping["Locality"], "location_pref");
  assert.equal(mapping["Budget Min"], "budget_min");
  assert.equal(mapping["Budget Max"], "budget_max");
  assert.equal(mapping["Remarks"], "notes");
});

test("transformMappedRows validates phones and parses budgets", () => {
  const mapping = autoGuessColumnMapping(["Name", "Phone", "Budget Max", "BHK"]);
  const result = transformMappedRows(
    [
      { Name: "Priya Nair", Phone: "9820112233", "Budget Max": "1.25 Cr", BHK: "3 BHK" },
      { Name: "Bad Phone", Phone: "12345", "Budget Max": "80L", BHK: "2 BHK" },
    ],
    mapping
  );
  assert.equal(result.valid.length, 1);
  assert.equal(result.valid[0].phone, "+919820112233");
  assert.equal(result.valid[0].budget_max, 12500000);
  assert.equal(result.invalid.length, 1);
  assert.equal(result.invalid[0].name, "Bad Phone");
});
