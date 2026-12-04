import { normalizeIndianPhone } from "./phone";
import { parseBudgetToINR } from "./format";
import type { LeadSource } from "@/types/database";

export type MappableLeadField =
  | "ignore"
  | "name"
  | "phone"
  | "email"
  | "project_interest"
  | "bhk"
  | "location_pref"
  | "budget_min"
  | "budget_max"
  | "campaign_name"
  | "source"
  | "notes";

export const MAPPABLE_FIELDS: { value: MappableLeadField; label: string }[] = [
  { value: "ignore", label: "— Ignore Column —" },
  { value: "name", label: "Name *" },
  { value: "phone", label: "Phone *" },
  { value: "email", label: "Email" },
  { value: "project_interest", label: "Project Interest" },
  { value: "bhk", label: "BHK / Config" },
  { value: "location_pref", label: "Location Preference" },
  { value: "budget_min", label: "Budget Min" },
  { value: "budget_max", label: "Budget Max" },
  { value: "campaign_name", label: "Campaign Name" },
  { value: "source", label: "Source" },
  { value: "notes", label: "Notes" },
];

export function autoGuessColumnMapping(
  headers: string[]
): Record<string, MappableLeadField> {
  const mapping: Record<string, MappableLeadField> = {};
  const used = new Set<MappableLeadField>();

  const rules: { field: MappableLeadField; patterns: RegExp[] }[] = [
    { field: "phone", patterns: [/phone/i, /mobile/i, /contact/i, /whatsapp/i, /tel/i] },
    { field: "name", patterns: [/^name$/i, /full.?name/i, /client/i, /lead.?name/i, /customer/i] },
    { field: "email", patterns: [/e?-?mail/i] },
    { field: "project_interest", patterns: [/project/i, /property/i, /tower/i, /interest/i] },
    { field: "bhk", patterns: [/bhk/i, /config/i, /unit/i, /flat/i, /type/i] },
    { field: "location_pref", patterns: [/location/i, /area/i, /locality/i, /city/i, /micro.?market/i] },
    { field: "budget_min", patterns: [/budget.?min/i, /min.?budget/i] },
    { field: "budget_max", patterns: [/budget.?max/i, /max.?budget/i, /^budget$/i] },
    { field: "campaign_name", patterns: [/campaign/i] },
    { field: "source", patterns: [/source/i, /channel/i] },
    { field: "notes", patterns: [/note/i, /remark/i, /comment/i, /description/i] },
  ];

  for (const header of headers) {
    let matched: MappableLeadField = "ignore";
    for (const rule of rules) {
      if (used.has(rule.field)) continue;
      if (rule.patterns.some((p) => p.test(header.trim()))) {
        matched = rule.field;
        used.add(rule.field);
        break;
      }
    }
    mapping[header] = matched;
  }

  return mapping;
}

export interface TransformedImportLead {
  rowIndex: number;
  name: string;
  phone: string;
  email: string | null;
  source: LeadSource;
  project_interest: string | null;
  bhk: string | null;
  location_pref: string | null;
  budget_min: number | null;
  budget_max: number | null;
  campaign_name: string | null;
  notes: string | null;
}

export interface ImportRowValidation {
  valid: TransformedImportLead[];
  invalid: { rowIndex: number; rawPhone: string; name: string; reason: string }[];
}

function normalizeSource(raw: string | undefined): LeadSource {
  const val = (raw || "").trim().toLowerCase();
  if (val === "meta" || val === "facebook" || val === "instagram") return "Meta";
  if (val === "walk-in" || val === "walkin" || val === "walk in") return "Walk-in";
  if (val === "manual") return "Manual";
  return "Excel";
}

export function transformMappedRows(
  rows: Record<string, unknown>[],
  mapping: Record<string, MappableLeadField>
): ImportRowValidation {
  const valid: TransformedImportLead[] = [];
  const invalid: { rowIndex: number; rawPhone: string; name: string; reason: string }[] = [];

  const fieldToHeaders = new Map<MappableLeadField, string>();
  for (const [header, field] of Object.entries(mapping)) {
    if (field !== "ignore" && !fieldToHeaders.has(field)) {
      fieldToHeaders.set(field, header);
    }
  }

  const getVal = (row: Record<string, unknown>, field: MappableLeadField): string => {
    const header = fieldToHeaders.get(field);
    if (!header) return "";
    const v = row[header];
    return v === null || v === undefined ? "" : String(v).trim();
  };

  rows.forEach((row, idx) => {
    const rowIndex = idx + 2; // 1-based + header row
    const rawName = getVal(row, "name");
    const rawPhone = getVal(row, "phone");
    const normalizedPhone = normalizeIndianPhone(rawPhone);

    if (!rawName) {
      invalid.push({
        rowIndex,
        rawPhone,
        name: "(missing)",
        reason: "Missing lead name",
      });
      return;
    }

    if (!normalizedPhone) {
      invalid.push({
        rowIndex,
        rawPhone: rawPhone || "(empty)",
        name: rawName,
        reason: "Invalid Indian phone number (expected 10 digits starting with 6-9)",
      });
      return;
    }

    const budgetMin = parseBudgetToINR(getVal(row, "budget_min"));
    const budgetMax = parseBudgetToINR(getVal(row, "budget_max"));

    valid.push({
      rowIndex,
      name: rawName,
      phone: normalizedPhone,
      email: getVal(row, "email") || null,
      source: normalizeSource(getVal(row, "source")),
      project_interest: getVal(row, "project_interest") || null,
      bhk: getVal(row, "bhk") || null,
      location_pref: getVal(row, "location_pref") || null,
      budget_min: budgetMin,
      budget_max: budgetMax && budgetMin && budgetMax < budgetMin ? budgetMin : budgetMax,
      campaign_name: getVal(row, "campaign_name") || null,
      notes: getVal(row, "notes") || null,
    });
  });

  return { valid, invalid };
}
