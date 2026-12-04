"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  computeCampaignPerformance,
  computeDashboardKPIs,
  computeLeadsPerDay,
  computeSourceDistribution,
  getFollowupsDueTodayOrOverdue,
} from "@/lib/dashboard-metrics";
import {
  formatBudgetRange,
  formatINRCompact,
  formatRelativeTime,
  isFollowupOverdue,
  renderWhatsAppTemplate,
} from "@/lib/format";
import { toWhatsAppDigits } from "@/lib/phone";
import { computeAgentLeaderboard } from "@/lib/roi-and-leaderboard";
import type {
  Activity,
  Agent,
  Deal,
  LeadWithAgent,
  MetaCampaignStat,
  SiteVisit,
} from "@/types/database";

const PIE_COLORS = ["#6366f1", "#10b981", "#0ea5e9", "#f59e0b"];

export function DashboardClient({
  leads,
  campaignStats,
  defaultWhatsappTemplate,
  agents = [],
  activities = [],
  visits = [],
  deals = [],
}: {
  leads: LeadWithAgent[];
  campaignStats: MetaCampaignStat[];
  defaultWhatsappTemplate: string;
  agents?: Agent[];
  activities?: Pick<
    Activity,
    "lead_id" | "type" | "created_at" | "created_by"
  >[];
  visits?: Pick<SiteVisit, "agent_id" | "status" | "scheduled_at">[];
  deals?: Pick<
    Deal,
    "agent_id" | "final_price" | "commission_amount" | "closed_at"
  >[];
}) {
  const topAgents = React.useMemo(
    () =>
      computeAgentLeaderboard({
        agents,
        leads,
        activities,
        visits,
        deals,
        period: "month",
      }).slice(0, 4),
    [agents, leads, activities, visits, deals]
  );
  const kpis = React.useMemo(() => computeDashboardKPIs(leads), [leads]);
  const leadsPerDay = React.useMemo(() => computeLeadsPerDay(leads, 14), [leads]);
  const campaignPerf = React.useMemo(
    () => computeCampaignPerformance(leads, campaignStats),
    [leads, campaignStats]
  );
  const sourcePie = React.useMemo(
    () => computeSourceDistribution(leads),
    [leads]
  );
  const dueFollowups = React.useMemo(
    () => getFollowupsDueTodayOrOverdue(leads),
    [leads]
  );

  const kpiCards = [
    {
      label: "Total Leads",
      value: kpis.totalLeads,
      icon: Users,
      accent: "text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-950/60",
    },
    {
      label: "Today's Leads",
      value: kpis.todaysLeads,
      icon: Sparkles,
      accent: "text-sky-600 bg-sky-50 dark:text-sky-400 dark:bg-sky-950/60",
    },
    {
      label: "Site Visits",
      value: kpis.siteVisits,
      icon: MapPin,
      accent: "text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/60",
    },
    {
      label: "Deals Won",
      value: kpis.wonLeads,
      icon: CheckCircle2,
      accent: "text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/60",
    },
    {
      label: "Conversion %",
      value: `${kpis.conversionRate}%`,
      icon: TrendingUp,
      accent: "text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-950/60",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sales Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Real-time overview of incoming Meta & portal leads, site visits, and
            today&apos;s follow-ups.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/pipeline">
            <Button variant="outline" size="sm">
              Open Pipeline
            </Button>
          </Link>
          <Link href="/leads">
            <Button size="sm">View All Leads</Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {card.label}
                  </span>
                  <div className={`rounded-lg p-2 ${card.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  {card.value}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row 1: Leads/Day + Source Pie */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Leads Per Day (Last 14 Days)</CardTitle>
            <CardDescription>Daily lead velocity across all channels</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={leadsPerDay}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  className="fill-muted-foreground"
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11 }}
                  className="fill-muted-foreground"
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid hsl(var(--border))",
                    backgroundColor: "hsl(var(--card))",
                    color: "hsl(var(--foreground))",
                    fontSize: "12px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="leads"
                  name="Leads"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#6366f1" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Leads by Source</CardTitle>
            <CardDescription>Meta Ads vs Excel vs Manual & Walk-in</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {sourcePie.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No lead data yet
              </div>
            ) : (
              <div className="flex h-full flex-col">
                <div className="flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sourcePie}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {sourcePie.map((_, idx) => (
                          <Cell
                            key={idx}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: "10px",
                          border: "1px solid hsl(var(--border))",
                          backgroundColor: "hsl(var(--card))",
                          color: "hsl(var(--foreground))",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  {sourcePie.map((entry, idx) => (
                    <div
                      key={entry.name}
                      className="flex items-center gap-1.5 text-xs"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                        }}
                      />
                      <span className="font-medium">{entry.name}</span>
                      <span className="text-muted-foreground">
                        ({entry.value})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Campaign Bar + Follow-ups Due Today */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              Leads by Campaign & Cost Per Lead
            </CardTitle>
            <CardDescription>
              Top campaigns with synced Meta ad spend & CPL
            </CardDescription>
          </CardHeader>
          <CardContent>
            {campaignPerf.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No campaign attribution data yet
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={campaignPerf}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        className="stroke-border"
                      />
                      <XAxis
                        dataKey="campaign"
                        tick={{ fontSize: 10 }}
                        tickFormatter={(v: string) =>
                          v.length > 14 ? `${v.slice(0, 14)}…` : v
                        }
                        className="fill-muted-foreground"
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11 }}
                        className="fill-muted-foreground"
                      />
                      <Tooltip
                        formatter={(value: number, name: string) => [
                          name === "cpl" ? `₹${value}` : value,
                          name === "cpl" ? "Cost/Lead" : "Leads",
                        ]}
                        contentStyle={{
                          borderRadius: "10px",
                          border: "1px solid hsl(var(--border))",
                          backgroundColor: "hsl(var(--card))",
                          color: "hsl(var(--foreground))",
                          fontSize: "12px",
                        }}
                      />
                      <Bar
                        dataKey="leads"
                        name="Leads"
                        fill="#6366f1"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="divide-y rounded-xl border">
                  {campaignPerf.slice(0, 4).map((c) => (
                    <div
                      key={c.campaign}
                      className="flex flex-col gap-1.5 px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="truncate font-medium">{c.campaign}</span>
                      <div className="flex flex-wrap items-center gap-2 text-muted-foreground sm:shrink-0 sm:gap-3">
                        <span>{c.leads} leads</span>
                        <span>
                          Spend:{" "}
                          <strong className="text-foreground">
                            {c.spend > 0 ? formatINRCompact(c.spend) : "—"}
                          </strong>
                        </span>
                        <Badge variant="secondary">
                          CPL: {c.cpl ? `₹${c.cpl.toLocaleString("en-IN")}` : "—"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4 text-indigo-600" />
                Follow-ups Due Today
              </CardTitle>
              <CardDescription>
                Overdue and today&apos;s scheduled callbacks ({dueFollowups.length})
              </CardDescription>
            </div>
            <Link href="/leads">
              <Button variant="ghost" size="sm" className="text-xs">
                See all
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {dueFollowups.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed text-center">
                <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-500" />
                <p className="text-sm font-medium">All caught up!</p>
                <p className="text-xs text-muted-foreground">
                  No overdue or pending follow-ups due today.
                </p>
              </div>
            ) : (
              <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                {dueFollowups.map((lead) => {
                  const overdue = isFollowupOverdue(
                    lead.next_followup_at,
                    lead.status
                  );
                  const waMsg = encodeURIComponent(
                    renderWhatsAppTemplate(defaultWhatsappTemplate, {
                      name: lead.name,
                      project: lead.project_interest,
                      bhk: lead.bhk,
                      location: lead.location_pref,
                      agent: lead.agent?.name,
                    })
                  );
                  return (
                    <div
                      key={lead.id}
                      className="flex items-center justify-between gap-3 rounded-xl border bg-muted/20 p-3 transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/leads/${lead.id}`}
                            className="truncate text-sm font-semibold hover:text-indigo-600"
                          >
                            {lead.name}
                          </Link>
                          <StatusBadge status={lead.status} />
                          {overdue && (
                            <Badge
                              variant="destructive"
                              className="gap-1 px-1.5 py-0 text-[10px]"
                            >
                              <AlertCircle className="h-2.5 w-2.5" />
                              Overdue
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {lead.project_interest || "Project TBD"} •{" "}
                          {formatBudgetRange(lead.budget_min, lead.budget_max)} •{" "}
                          <span
                            className={
                              overdue
                                ? "font-medium text-red-600 dark:text-red-400"
                                : ""
                            }
                          >
                            {formatRelativeTime(lead.next_followup_at)}
                          </span>
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <a
                          href={`tel:${lead.phone}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-card hover:bg-accent"
                          title="Call"
                        >
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                        <a
                          href={`https://wa.me/${toWhatsAppDigits(
                            lead.phone
                          )}?text=${waMsg}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          title="WhatsApp"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Best Performing Agents */}
      {topAgents.length > 0 && (
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Trophy className="h-4 w-4 text-amber-500" />
                Best Performing Agents (Last 30 Days)
              </CardTitle>
              <CardDescription>
                Top advisors ranked by closed sales, site visits, and call
                activity
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/agents">
                <Button variant="outline" size="sm" className="text-xs">
                  Manage Agents
                </Button>
              </Link>
              <Link href="/leaderboard">
                <Button variant="ghost" size="sm" className="text-xs">
                  Full Leaderboard
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {topAgents.map((agent, idx) => (
                <div
                  key={agent.agentId}
                  className={`rounded-xl border p-4 transition-shadow hover:shadow-md ${
                    idx === 0
                      ? "border-amber-300 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/20"
                      : "bg-muted/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={idx === 0 ? "default" : "secondary"}
                      className="font-mono text-[10px]"
                    >
                      #{idx + 1} {idx === 0 ? "Top Performer" : ""}
                    </Badge>
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {agent.dealsWon} won
                    </span>
                  </div>
                  <p className="mt-2 truncate text-sm font-bold">
                    {agent.agentName}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {agent.role}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-2.5 text-xs">
                    <div>
                      <p className="text-[10px] text-muted-foreground">
                        Revenue
                      </p>
                      <p className="font-bold">
                        {formatINRCompact(agent.revenue)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">
                        Commission
                      </p>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400">
                        {formatINRCompact(agent.commission)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {agent.calls} calls • {agent.visits} site visits
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
