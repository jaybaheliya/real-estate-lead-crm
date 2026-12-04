"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  Flame,
  Megaphone,
  MessageCircle,
  Phone,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  LeadScoreBadge,
  SourceBadge,
  StatusBadge,
} from "@/components/ui/status-badge";
import {
  formatBudgetRange,
  formatRelativeTime,
  isFollowupOverdue,
  renderWhatsAppTemplate,
} from "@/lib/format";
import { isNoContactIn48Hours } from "@/lib/lead-scoring";
import { toWhatsAppDigits } from "@/lib/phone";
import type { LeadWithAgent } from "@/types/database";

function LeadActionRow({
  lead,
  defaultTemplate,
}: {
  lead: LeadWithAgent;
  defaultTemplate: string;
}) {
  const overdue = isFollowupOverdue(lead.next_followup_at, lead.status);
  const noContact48h = isNoContactIn48Hours(lead);
  const waText = encodeURIComponent(
    renderWhatsAppTemplate(defaultTemplate, {
      name: lead.name,
      project: lead.project_interest,
      bhk: lead.bhk,
      location: lead.location_pref,
      agent: lead.agent?.name,
    })
  );

  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/leads/${lead.id}`}
            className="truncate text-sm font-semibold hover:text-indigo-600"
          >
            {lead.name}
          </Link>
          <StatusBadge status={lead.status} />
          <SourceBadge source={lead.source} />
          <LeadScoreBadge score={lead.score} tier={lead.score_tier} />
          {noContact48h && (
            <Badge variant="destructive" className="text-[10px]">
              No contact in 48h
            </Badge>
          )}
          {overdue && (
            <Badge variant="destructive" className="text-[10px]">
              Overdue
            </Badge>
          )}
        </div>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {lead.project_interest || "Project TBD"} •{" "}
          {formatBudgetRange(lead.budget_min, lead.budget_max)} •{" "}
          {lead.agent?.name || "Unassigned"} •{" "}
          {lead.next_followup_at
            ? `Follow-up ${formatRelativeTime(lead.next_followup_at)}`
            : `Created ${formatRelativeTime(lead.created_at)}`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <a
          href={`tel:${lead.phone}`}
          className="inline-flex h-8 items-center gap-1 rounded-lg border bg-card px-2.5 text-xs font-medium hover:bg-accent"
        >
          <Phone className="h-3.5 w-3.5" />
          Call
        </a>
        <a
          href={`https://wa.me/${toWhatsAppDigits(lead.phone)}?text=${waText}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-medium text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp
        </a>
      </div>
    </div>
  );
}

export function TodayDigestClient({
  leads,
  defaultTemplate,
}: {
  leads: LeadWithAgent[];
  defaultTemplate: string;
}) {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const yesterdayStart = new Date();
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);
  yesterdayStart.setHours(0, 0, 0, 0);

  const followupsDue = leads
    .filter(
      (l) =>
        l.next_followup_at &&
        l.status !== "won" &&
        l.status !== "lost" &&
        new Date(l.next_followup_at).getTime() <= endOfToday.getTime()
    )
    .sort(
      (a, b) =>
        new Date(a.next_followup_at!).getTime() -
        new Date(b.next_followup_at!).getTime()
    );

  const overdueCount = followupsDue.filter((l) =>
    isFollowupOverdue(l.next_followup_at, l.status)
  ).length;

  const noContact48hLeads = leads.filter((l) => isNoContactIn48Hours(l));
  const hotLeads = leads.filter(
    (l) =>
      l.status !== "won" &&
      l.status !== "lost" &&
      (l.score_tier === "Hot" || (l.score ?? 0) >= 70)
  );
  const newMetaLeads = leads.filter(
    (l) =>
      l.source === "Meta" &&
      new Date(l.created_at).getTime() >= yesterdayStart.getTime()
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Today&apos;s Priority Digest
        </h1>
        <p className="text-sm text-muted-foreground">
          Your daily action queue: overdue callbacks, 48h untouched leads, Hot
          prospects, and fresh Meta leads.
        </p>
      </div>

      {/* Overdue Follow-up Banner */}
      {(overdueCount > 0 || noContact48hLeads.length > 0) && (
        <div className="flex flex-col gap-2 rounded-2xl border border-red-300 bg-red-50/90 p-4 text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <p className="text-sm font-semibold">
                Attention Needed: {overdueCount} overdue follow-up(s) and{" "}
                {noContact48hLeads.length} lead(s) with no contact in 48 hours
              </p>
              <p className="text-xs opacity-85">
                Fast follow-up dramatically improves site visit conversions.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Summary Pills */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Follow-ups Due</p>
          <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
            {followupsDue.length}
          </p>
        </Card>
        <Card className="border-red-200/80 p-4 dark:border-red-900/60">
          <p className="text-xs text-red-600 dark:text-red-400">
            No Contact 48h+
          </p>
          <p className="mt-1 text-2xl font-bold text-red-600 dark:text-red-400">
            {noContact48hLeads.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-rose-600 dark:text-rose-400">Hot Leads</p>
          <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {hotLeads.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-sky-600 dark:text-sky-400">
            New Meta (Since Yesterday)
          </p>
          <p className="mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400">
            {newMetaLeads.length}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4 w-4 text-indigo-600" />
              Follow-ups Due Today ({followupsDue.length})
            </CardTitle>
            <CardDescription>Overdue items appear first</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {followupsDue.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No follow-ups due today.
              </p>
            ) : (
              followupsDue.map((lead) => (
                <LeadActionRow
                  key={lead.id}
                  lead={lead}
                  defaultTemplate={defaultTemplate}
                />
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Flame className="h-4 w-4 text-rose-600" />
              Hot Leads ({hotLeads.length})
            </CardTitle>
            <CardDescription>
              Highest-scoring prospects (Score 70+)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {hotLeads.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No Hot leads yet—log calls or visits to boost lead scores.
              </p>
            ) : (
              hotLeads.map((lead) => (
                <LeadActionRow
                  key={lead.id}
                  lead={lead}
                  defaultTemplate={defaultTemplate}
                />
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              No Contact in 48 Hours ({noContact48hLeads.length})
            </CardTitle>
            <CardDescription>
              Active leads untouched for over 48h
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {noContact48hLeads.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                All active leads have been contacted within 48 hours!
              </p>
            ) : (
              noContact48hLeads.slice(0, 10).map((lead) => (
                <LeadActionRow
                  key={lead.id}
                  lead={lead}
                  defaultTemplate={defaultTemplate}
                />
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Megaphone className="h-4 w-4 text-blue-600" />
              New Meta Leads Since Yesterday ({newMetaLeads.length})
            </CardTitle>
            <CardDescription>
              Fresh Facebook & Instagram Lead Ads enquiries
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {newMetaLeads.length === 0 ? (
              <div className="flex flex-col items-center py-6 text-center text-sm text-muted-foreground">
                <Sparkles className="mb-1.5 h-5 w-5 text-muted-foreground" />
                No new Meta leads since yesterday.
              </div>
            ) : (
              newMetaLeads.map((lead) => (
                <LeadActionRow
                  key={lead.id}
                  lead={lead}
                  defaultTemplate={defaultTemplate}
                />
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
