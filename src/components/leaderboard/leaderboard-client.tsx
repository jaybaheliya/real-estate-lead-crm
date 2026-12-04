"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Award, BadgeIndianRupee, CalendarCheck2, Phone, Trophy } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { computeAgentLeaderboard } from "@/lib/roi-and-leaderboard";
import { formatINRCompact } from "@/lib/format";
import type { Activity, Agent, Deal, Lead, SiteVisit } from "@/types/database";

export function LeaderboardClient({
  agents,
  leads,
  activities,
  visits,
  deals,
}: {
  agents: Agent[];
  leads: Pick<Lead, "id" | "assigned_to">[];
  activities: Pick<Activity, "lead_id" | "type" | "created_at" | "created_by">[];
  visits: Pick<SiteVisit, "agent_id" | "status" | "scheduled_at">[];
  deals: Pick<Deal, "agent_id" | "final_price" | "commission_amount" | "closed_at">[];
}) {
  const [period, setPeriod] = React.useState<"week" | "month">("month");

  const board = React.useMemo(
    () =>
      computeAgentLeaderboard({
        agents,
        leads,
        activities,
        visits,
        deals,
        period,
      }),
    [agents, leads, activities, visits, deals, period]
  );

  const topAgent = board[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Agent Leaderboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Track calls, site visits, deals closed, revenue, and brokerage
            earned per advisor.
          </p>
        </div>
        <div className="inline-flex rounded-lg border bg-card p-0.5">
          <Button
            size="sm"
            variant={period === "week" ? "default" : "ghost"}
            onClick={() => setPeriod("week")}
          >
            This Week (7d)
          </Button>
          <Button
            size="sm"
            variant={period === "month" ? "default" : "ghost"}
            onClick={() => setPeriod("month")}
          >
            This Month (30d)
          </Button>
        </div>
      </div>

      {topAgent && (
        <Card className="border-amber-300/70 bg-gradient-to-r from-amber-50/80 via-indigo-50/40 to-card dark:border-amber-900/50 dark:from-amber-950/30 dark:via-indigo-950/20">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Top Performer ({period === "week" ? "7 Days" : "30 Days"})
                </p>
                <h2 className="text-xl font-bold">{topAgent.agentName}</h2>
                <p className="text-xs text-muted-foreground">{topAgent.role}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Revenue Closed</p>
                <p className="font-bold text-indigo-600 dark:text-indigo-400">
                  {formatINRCompact(topAgent.revenue)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Commission</p>
                <p className="font-bold text-emerald-600 dark:text-emerald-400">
                  {formatINRCompact(topAgent.commission)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Deals / Visits</p>
                <p className="font-bold">
                  {topAgent.dealsWon} won • {topAgent.visits} visits
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Standings</CardTitle>
            <CardDescription>
              Ranked by closed revenue, deals won, and field activity
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rank</TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead className="text-right">Calls</TableHead>
                  <TableHead className="text-right">Visits</TableHead>
                  <TableHead className="text-right">Won</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {board.map((row, idx) => (
                  <TableRow key={row.agentId}>
                    <TableCell>
                      <Badge
                        variant={idx === 0 ? "default" : "secondary"}
                        className="font-mono"
                      >
                        #{idx + 1}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <p className="font-semibold">{row.agentName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {row.role}
                      </p>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="inline-flex items-center gap-1 text-xs">
                        <Phone className="h-3 w-3 text-sky-500" />
                        {row.calls}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="inline-flex items-center gap-1 text-xs">
                        <CalendarCheck2 className="h-3 w-3 text-amber-500" />
                        {row.visits}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3.5 w-3.5 text-emerald-500" />
                        {row.dealsWon}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatINRCompact(row.revenue)}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      <span className="inline-flex items-center gap-1">
                        <BadgeIndianRupee className="h-3.5 w-3.5" />
                        {formatINRCompact(row.commission)}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Revenue by Agent</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={board}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis
                  dataKey="agentName"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => v.split(" ")[0]}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) =>
                    `₹${(v / 10000000).toFixed(1)}Cr`
                  }
                />
                <Tooltip
                  formatter={(v: number) => formatINRCompact(v)}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid hsl(var(--border))",
                    backgroundColor: "hsl(var(--card))",
                    color: "hsl(var(--foreground))",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#6366f1"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
