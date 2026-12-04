export type LeadSource = "Meta" | "Excel" | "Manual" | "Walk-in" | "Website";

export type LeadStatus =
  | "new"
  | "contacted"
  | "site_visit"
  | "negotiation"
  | "won"
  | "lost";

export type ScoreTier = "Hot" | "Warm" | "Cold";

export type ActivityType =
  | "call"
  | "whatsapp"
  | "note"
  | "status_change"
  | "visit";

export interface Agent {
  id: string;
  name: string;
  phone: string;
  role: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  source: LeadSource;
  campaign_name: string | null;
  ad_name: string | null;
  form_name: string | null;
  project_interest: string | null;
  budget_min: number | null;
  budget_max: number | null;
  bhk: string | null;
  location_pref: string | null;
  status: LeadStatus;
  assigned_to: string | null;
  next_followup_at: string | null;
  notes: string | null;
  score?: number;
  score_tier?: ScoreTier;
  last_contacted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadWithAgent extends Lead {
  agent?: Pick<Agent, "id" | "name" | "phone" | "role"> | null;
  last_activity_at?: string | null;
  last_activity_content?: string | null;
}

export interface Activity {
  id: string;
  lead_id: string;
  type: ActivityType;
  content: string;
  created_at: string;
  created_by: string | null;
}

export interface MetaAccount {
  id: string;
  name: string;
  page_id: string;
  ad_account_id: string;
  access_token?: string;
  masked_token?: string;
  connected_at: string;
  last_synced_at: string | null;
}

export interface MetaCampaignStat {
  id: string;
  meta_account_id: string;
  campaign_id: string;
  campaign_name: string;
  spend: number;
  leads_count: number;
  date: string;
}

export interface WhatsappTemplate {
  id: string;
  name: string;
  category: string;
  message: string;
  is_default: boolean;
  created_at: string;
}

// Inventory Module
export type UnitStatus = "available" | "hold" | "sold";

export interface Project {
  id: string;
  name: string;
  slug: string;
  location: string;
  rera_number: string | null;
  possession_date: string | null;
  description: string | null;
  amenities: string[] | null;
  created_at: string;
}

export interface Tower {
  id: string;
  project_id: string;
  name: string;
  total_floors: number;
  created_at: string;
}

export interface Unit {
  id: string;
  project_id: string;
  tower_id: string;
  unit_no: string;
  floor: number;
  bhk: string;
  carpet_area: number;
  builtup_area: number | null;
  super_builtup_area: number | null;
  price: number;
  facing: string;
  status: UnitStatus;
  notes: string | null;
  created_at: string;
}

export interface UnitWithRelations extends Unit {
  project?: Pick<Project, "id" | "name" | "slug" | "location"> | null;
  tower?: Pick<Tower, "id" | "name" | "total_floors"> | null;
}

// Site Visits
export type SiteVisitStatus = "scheduled" | "done" | "no-show";

export interface SiteVisit {
  id: string;
  lead_id: string;
  project_id: string | null;
  unit_id: string | null;
  agent_id: string | null;
  scheduled_at: string;
  status: SiteVisitStatus;
  notes: string | null;
  created_at: string;
}

export interface SiteVisitWithDetails extends SiteVisit {
  lead?: Pick<Lead, "id" | "name" | "phone" | "project_interest" | "bhk"> | null;
  project?: Pick<Project, "id" | "name" | "location"> | null;
  unit?: Pick<Unit, "id" | "unit_no" | "bhk" | "price"> | null;
  agent?: Pick<Agent, "id" | "name" | "phone"> | null;
}

// Deals & Milestones
export type MilestoneName = "token" | "booking" | "agreement" | "registration";

export interface DealMilestone {
  id: string;
  deal_id: string;
  name: MilestoneName;
  amount: number;
  due_date: string;
  is_received: boolean;
  received_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface Deal {
  id: string;
  lead_id: string;
  unit_id: string | null;
  agent_id: string | null;
  project_name: string;
  final_price: number;
  commission_pct: number;
  commission_amount: number;
  notes: string | null;
  closed_at: string;
  created_at: string;
}

export interface DealWithDetails extends Deal {
  lead?: Pick<Lead, "id" | "name" | "phone" | "source" | "campaign_name"> | null;
  unit?: Pick<Unit, "id" | "unit_no" | "bhk"> | null;
  agent?: Pick<Agent, "id" | "name" | "phone"> | null;
  milestones?: DealMilestone[];
}

// Document Vault
export type DocumentCategory = "KYC" | "Agreement" | "Receipt" | "Other";

export interface LeadDocument {
  id: string;
  lead_id: string;
  title: string;
  category: DocumentCategory;
  file_path: string;
  file_name: string;
  mime_type: string | null;
  file_size: number | null;
  uploaded_by: string | null;
  created_at: string;
}

export const LEAD_STATUSES: {
  value: LeadStatus;
  label: string;
  color: string;
  badgeClass: string;
  columnAccent: string;
}[] = [
  {
    value: "new",
    label: "New",
    color: "#6366f1",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
    columnAccent: "border-t-indigo-500",
  },
  {
    value: "contacted",
    label: "Contacted",
    color: "#0ea5e9",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    columnAccent: "border-t-sky-500",
  },
  {
    value: "site_visit",
    label: "Site Visit",
    color: "#f59e0b",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    columnAccent: "border-t-amber-500",
  },
  {
    value: "negotiation",
    label: "Negotiation",
    color: "#8b5cf6",
    badgeClass:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800",
    columnAccent: "border-t-violet-500",
  },
  {
    value: "won",
    label: "Won",
    color: "#10b981",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    columnAccent: "border-t-emerald-500",
  },
  {
    value: "lost",
    label: "Lost",
    color: "#64748b",
    badgeClass:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-400 dark:border-slate-700",
    columnAccent: "border-t-slate-400",
  },
];

export const LEAD_SOURCES: LeadSource[] = [
  "Meta",
  "Website",
  "Excel",
  "Manual",
  "Walk-in",
];
