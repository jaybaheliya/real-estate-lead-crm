import * as XLSX from "xlsx";
import { formatBudgetRange } from "./format";
import type {
  Activity,
  Agent,
  LeadWithAgent,
  MetaCampaignStat,
  WhatsappTemplate,
} from "@/types/database";

function autoFitColumns(rows: Record<string, unknown>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const maxLen = Math.max(
      key.length,
      ...rows.map((r) => String(r[key] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 2, 12), 45) };
  });
}

function appendFormattedSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  rows: Record<string, unknown>[],
  emptyHeaders: string[]
) {
  const data =
    rows.length > 0
      ? rows
      : [Object.fromEntries(emptyHeaders.map((h) => [h, ""]))];
  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = autoFitColumns(data);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
}

export function mapLeadsForExcel(leads: LeadWithAgent[]) {
  return leads.map((l) => ({
    ID: l.id,
    Name: l.name,
    Phone: l.phone,
    Email: l.email || "",
    Source: l.source,
    Status: l.status,
    Project: l.project_interest || "",
    BHK: l.bhk || "",
    Location: l.location_pref || "",
    "Budget Range": formatBudgetRange(l.budget_min, l.budget_max),
    "Budget Min (INR)": l.budget_min ?? "",
    "Budget Max (INR)": l.budget_max ?? "",
    "Campaign Name": l.campaign_name || "",
    "Ad Name": l.ad_name || "",
    "Form Name": l.form_name || "",
    "Assigned Agent": l.agent?.name || "Unassigned",
    "Next Follow-up": l.next_followup_at || "",
    Notes: l.notes || "",
    "Created At": l.created_at,
  }));
}

export function buildLeadsWorkbook(leads: LeadWithAgent[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const rows = mapLeadsForExcel(leads);
  appendFormattedSheet(wb, "Leads", rows, [
    "ID",
    "Name",
    "Phone",
    "Email",
    "Source",
    "Status",
    "Project",
    "BHK",
    "Location",
    "Budget Range",
    "Assigned Agent",
    "Next Follow-up",
    "Notes",
    "Created At",
  ]);
  return wb;
}

export interface CampaignExportRow {
  campaign_id: string;
  campaign_name: string;
  spend: number;
  leads: number;
}

export function buildMetaCampaignsWorkbook(
  campaigns: CampaignExportRow[]
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const rows = campaigns.map((c) => ({
    "Campaign ID": c.campaign_id,
    "Campaign Name": c.campaign_name,
    "Spend (INR)": Math.round(c.spend),
    Leads: c.leads,
    "Cost Per Lead (INR)": c.leads > 0 ? Math.round(c.spend / c.leads) : "",
  }));
  appendFormattedSheet(wb, "Meta Campaigns", rows, [
    "Campaign ID",
    "Campaign Name",
    "Spend (INR)",
    "Leads",
    "Cost Per Lead (INR)",
  ]);
  return wb;
}

export interface FullCrmExportData {
  leads: LeadWithAgent[];
  activities: (Activity & { lead_name?: string; lead_phone?: string })[];
  agents: Agent[];
  campaignStats: MetaCampaignStat[];
  templates: WhatsappTemplate[];
}

export function buildFullCrmWorkbook(data: FullCrmExportData): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  // 1. Leads
  appendFormattedSheet(wb, "Leads", mapLeadsForExcel(data.leads), [
    "ID",
    "Name",
    "Phone",
    "Source",
    "Status",
  ]);

  // 2. Activities
  const activityRows = data.activities.map((a) => ({
    ID: a.id,
    "Lead ID": a.lead_id,
    "Lead Name": a.lead_name || "",
    "Lead Phone": a.lead_phone || "",
    Type: a.type,
    Content: a.content,
    "Created By": a.created_by || "",
    "Created At": a.created_at,
  }));
  appendFormattedSheet(wb, "Activities", activityRows, [
    "ID",
    "Lead ID",
    "Lead Name",
    "Type",
    "Content",
    "Created By",
    "Created At",
  ]);

  // 3. Agents
  const agentRows = data.agents.map((ag) => ({
    ID: ag.id,
    Name: ag.name,
    Phone: ag.phone,
    Role: ag.role,
    Email: ag.email || "",
    Active: ag.is_active ? "Yes" : "No",
    "Created At": ag.created_at,
  }));
  appendFormattedSheet(wb, "Agents", agentRows, [
    "ID",
    "Name",
    "Phone",
    "Role",
    "Email",
    "Active",
  ]);

  // 4. Meta Campaign Stats (daily breakdown)
  const statRows = data.campaignStats.map((s) => ({
    Date: s.date,
    "Campaign ID": s.campaign_id,
    "Campaign Name": s.campaign_name,
    "Spend (INR)": Number(s.spend || 0),
    Leads: s.leads_count,
    "Cost Per Lead (INR)":
      s.leads_count > 0 ? Math.round(Number(s.spend || 0) / s.leads_count) : "",
  }));
  appendFormattedSheet(wb, "Meta Campaign Stats", statRows, [
    "Date",
    "Campaign ID",
    "Campaign Name",
    "Spend (INR)",
    "Leads",
  ]);

  // 5. WhatsApp Templates
  const templateRows = data.templates.map((t) => ({
    Name: t.name,
    Category: t.category,
    Default: t.is_default ? "Yes" : "No",
    Message: t.message,
    "Created At": t.created_at,
  }));
  appendFormattedSheet(wb, "WhatsApp Templates", templateRows, [
    "Name",
    "Category",
    "Default",
    "Message",
  ]);

  return wb;
}

export function downloadWorkbookInBrowser(
  wb: XLSX.WorkBook,
  filename: string
) {
  XLSX.writeFile(wb, filename);
}
