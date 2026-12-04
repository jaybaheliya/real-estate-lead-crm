import {
  LEAD_STATUSES,
  type LeadSource,
  type LeadStatus,
  type ScoreTier,
} from "@/types/database";
import { cn } from "@/lib/format";

export function StatusBadge({
  status,
  className,
}: {
  status: LeadStatus;
  className?: string;
}) {
  const meta =
    LEAD_STATUSES.find((s) => s.value === status) ?? LEAD_STATUSES[0];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        meta.badgeClass,
        className
      )}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.color }}
      />
      {meta.label}
    </span>
  );
}

const SOURCE_STYLES: Record<LeadSource, string> = {
  Meta: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
  Website:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
  Excel:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  Manual:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  "Walk-in":
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
};

const SCORE_STYLES: Record<ScoreTier, string> = {
  Hot: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  Warm: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  Cold: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
};

export function LeadScoreBadge({
  score = 0,
  tier = "Cold",
  className,
}: {
  score?: number;
  tier?: ScoreTier;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        SCORE_STYLES[tier] ?? SCORE_STYLES.Cold,
        className
      )}
      title={`Lead Score: ${score}/100`}
    >
      {tier === "Hot" ? "🔥" : tier === "Warm" ? "☀️" : "❄️"} {tier} ({score})
    </span>
  );
}

export function SourceBadge({
  source,
  className,
}: {
  source: LeadSource;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium",
        SOURCE_STYLES[source] ?? SOURCE_STYLES.Manual,
        className
      )}
    >
      {source}
    </span>
  );
}
