import { normalizeIndianPhone } from "./phone";
import { parseBudgetToINR } from "./format";

export interface MetaFieldDataItem {
  name: string;
  values: string[];
}

export interface MetaLeadGraphResponse {
  id: string;
  created_time?: string;
  ad_name?: string;
  campaign_name?: string;
  form_id?: string;
  form_name?: string;
  field_data?: MetaFieldDataItem[];
}

export interface MappedMetaLead {
  name: string;
  phone: string;
  email: string | null;
  source: "Meta";
  campaign_name: string | null;
  ad_name: string | null;
  form_name: string | null;
  project_interest: string | null;
  bhk: string | null;
  location_pref: string | null;
  budget_min: number | null;
  budget_max: number | null;
  notes: string | null;
}

export function mapMetaLeadToCrm(
  payload: MetaLeadGraphResponse
): MappedMetaLead | null {
  const fields = new Map<string, string>();
  for (const item of payload.field_data || []) {
    const key = item.name.trim().toLowerCase();
    const val = item.values?.[0]?.trim();
    if (key && val) fields.set(key, val);
  }

  const findField = (candidates: string[]): string | null => {
    for (const c of candidates) {
      if (fields.has(c)) return fields.get(c)!;
    }
    for (const [k, v] of Array.from(fields.entries())) {
      if (candidates.some((c) => k.includes(c))) return v;
    }
    return null;
  };

  const fullName =
    findField(["full_name", "name"]) ||
    [findField(["first_name"]), findField(["last_name"])]
      .filter(Boolean)
      .join(" ") ||
    "Meta Lead";

  const rawPhone = findField(["phone_number", "phone", "mobile", "whatsapp"]);
  const normalizedPhone = normalizeIndianPhone(rawPhone);
  if (!normalizedPhone) {
    return null;
  }

  const rawBudget = findField(["budget", "price_range", "investment"]);
  const parsedBudget = parseBudgetToINR(rawBudget);

  const projectInterest = findField(["project", "project_name", "property"]);
  const bhk = findField(["bhk", "configuration", "bedroom", "flat_type"]);
  const locationPref = findField(["location", "preferred_location", "city", "area"]);
  const email = findField(["email"]);

  // Capture any extra custom answers into notes
  const knownKeys = new Set([
    "full_name",
    "name",
    "first_name",
    "last_name",
    "phone_number",
    "phone",
    "mobile",
    "whatsapp",
    "email",
    "budget",
    "price_range",
    "project",
    "project_name",
    "bhk",
    "configuration",
    "location",
    "preferred_location",
    "city",
    "area",
  ]);

  const extraAnswers: string[] = [];
  for (const [k, v] of Array.from(fields.entries())) {
    if (!knownKeys.has(k)) {
      extraAnswers.push(`${k}: ${v}`);
    }
  }

  return {
    name: fullName,
    phone: normalizedPhone,
    email,
    source: "Meta",
    campaign_name: payload.campaign_name || null,
    ad_name: payload.ad_name || null,
    form_name: payload.form_name || payload.form_id || null,
    project_interest: projectInterest,
    bhk,
    location_pref: locationPref,
    budget_min: parsedBudget,
    budget_max: parsedBudget,
    notes: extraAnswers.length > 0 ? extraAnswers.join(" | ") : null,
  };
}

export interface MetaInsightAction {
  action_type: string;
  value: string;
}

export function extractLeadCountFromActions(
  actions?: MetaInsightAction[]
): number {
  if (!actions || actions.length === 0) return 0;
  const preferredOrder = [
    "lead",
    "onsite_conversion.lead_grouped",
    "offsite_conversion.fb_pixel_lead",
  ];
  for (const type of preferredOrder) {
    const match = actions.find((a) => a.action_type === type);
    if (match) {
      const parsed = parseInt(match.value, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
  }
  return 0;
}

export function formatAdAccountId(adAccountId: string): string {
  const trimmed = adAccountId.trim();
  return trimmed.startsWith("act_") ? trimmed : `act_${trimmed}`;
}
