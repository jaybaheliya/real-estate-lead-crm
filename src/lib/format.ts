import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNow, isPast, isToday, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats an integer INR amount into concise Indian notation (Lakhs / Crores).
 * Example: 8500000 -> "₹85 L", 14500000 -> "₹1.45 Cr"
 */
export function formatINRCompact(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "—";
  }
  if (amount >= 10_000_000) {
    const cr = amount / 10_000_000;
    return `₹${Number(cr.toFixed(2))} Cr`;
  }
  if (amount >= 100_000) {
    const lakhs = amount / 100_000;
    return `₹${Number(lakhs.toFixed(1))} L`;
  }
  if (amount >= 1_000) {
    return `₹${Math.round(amount).toLocaleString("en-IN")}`;
  }
  return `₹${amount}`;
}

export function formatBudgetRange(
  min: number | null | undefined,
  max: number | null | undefined
): string {
  if (!min && !max) return "Budget TBD";
  if (min && max) {
    if (min === max) return formatINRCompact(min);
    return `${formatINRCompact(min)} – ${formatINRCompact(max)}`;
  }
  if (min) return `${formatINRCompact(min)}+`;
  return `Up to ${formatINRCompact(max)}`;
}

/**
 * Parses human-friendly budget inputs like "85L", "1.5 Cr", "7500000", "90 lakhs"
 * into numeric INR (rupees).
 */
export function parseBudgetToINR(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.round(raw) : null;

  const text = raw.trim().toLowerCase().replace(/[,₹\s]/g, "");
  if (!text) return null;

  const numMatch = text.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return null;
  const num = parseFloat(numMatch[1]);
  if (Number.isNaN(num)) return null;

  if (text.includes("cr") || text.includes("crore")) {
    return Math.round(num * 10_000_000);
  }
  if (text.includes("l") || text.includes("lac") || text.includes("lakh")) {
    return Math.round(num * 100_000);
  }
  // Heuristic: values under 500 without suffix are usually Lakhs in Indian real estate sheets
  if (num > 0 && num < 500) {
    return Math.round(num * 100_000);
  }
  return Math.round(num);
}

export function formatRelativeTime(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  try {
    return formatDistanceToNow(parseISO(isoDate), { addSuffix: true });
  } catch {
    return "—";
  }
}

export function isFollowupOverdue(isoDate: string | null | undefined, status?: string): boolean {
  if (!isoDate) return false;
  if (status === "won" || status === "lost") return false;
  try {
    return isPast(parseISO(isoDate));
  } catch {
    return false;
  }
}

export function isFollowupDueToday(isoDate: string | null | undefined, status?: string): boolean {
  if (!isoDate) return false;
  if (status === "won" || status === "lost") return false;
  try {
    const d = parseISO(isoDate);
    return isToday(d);
  } catch {
    return false;
  }
}

export function renderWhatsAppTemplate(
  template: string,
  vars: {
    name?: string | null;
    project?: string | null;
    bhk?: string | null;
    location?: string | null;
    agent?: string | null;
  }
): string {
  return template
    .replace(/\{\{name\}\}/gi, vars.name?.trim() || "there")
    .replace(/\{\{project\}\}/gi, vars.project?.trim() || "our project")
    .replace(/\{\{bhk\}\}/gi, vars.bhk?.trim() || "residence")
    .replace(/\{\{location\}\}/gi, vars.location?.trim() || "Mumbai")
    .replace(/\{\{agent\}\}/gi, vars.agent?.trim() || "our team");
}
