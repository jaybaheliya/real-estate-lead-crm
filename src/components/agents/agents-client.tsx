"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Activity as ActivityIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QuickCreateAgentDialog } from "@/components/agents/quick-create-agent-dialog";
import { formatINRCompact, formatRelativeTime } from "@/lib/format";
import { formatIndianPhoneDisplay } from "@/lib/phone";
import { findDuplicateAgent, validateAgentInput } from "@/lib/agents";
import {
  buildAgentTrackingSummaries,
  type AgentPerformanceSummary,
} from "@/lib/agent-tracking";
import { createClient } from "@/lib/supabase/client";
import type {
  Activity,
  Agent,
  Deal,
  Lead,
  SiteVisit,
} from "@/types/database";

export function AgentsClient({
  initialAgents,
  leads,
  activities,
  visits,
  deals,
}: {
  initialAgents: Agent[];
  leads: Pick<
    Lead,
    "id" | "name" | "assigned_to" | "status" | "score_tier" | "score"
  >[];
  activities: Pick<
    Activity,
    "id" | "lead_id" | "type" | "content" | "created_at" | "created_by"
  >[];
  visits: Pick<
    SiteVisit,
    "id" | "lead_id" | "agent_id" | "status" | "scheduled_at"
  >[];
  deals: Pick<
    Deal,
    "id" | "agent_id" | "final_price" | "commission_amount" | "closed_at"
  >[];
}) {
  const router = useRouter();
  const [agents, setAgents] = React.useState<Agent[]>(initialAgents);
  const [activeTab, setActiveTab] = React.useState<"roster" | "activity">(
    "roster"
  );
  const [createOpen, setCreateOpen] = React.useState(false);
  const [selectedSummary, setSelectedSummary] =
    React.useState<AgentPerformanceSummary | null>(null);

  // Activity feed filters
  const [agentFilter, setAgentFilter] = React.useState("all");
  const [typeFilter, setTypeFilter] = React.useState("all");

  // Edit agent modal
  const [editingAgent, setEditingAgent] = React.useState<Agent | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editPhone, setEditPhone] = React.useState("");
  const [editRole, setEditRole] = React.useState("Sales Executive");
  const [editEmail, setEditEmail] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setAgents(initialAgents);
  }, [initialAgents]);

  const { summaries, feed } = React.useMemo(
    () =>
      buildAgentTrackingSummaries({
        agents,
        leads,
        activities,
        visits,
        deals,
      }),
    [agents, leads, activities, visits, deals]
  );

  const filteredFeed = React.useMemo(() => {
    return feed.filter((item) => {
      if (agentFilter !== "all" && item.agentId !== agentFilter) return false;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      return true;
    });
  }, [feed, agentFilter, typeFilter]);

  function openEdit(agent: Agent) {
    setEditingAgent(agent);
    setEditName(agent.name);
    setEditPhone(agent.phone);
    setEditRole(agent.role);
    setEditEmail(agent.email || "");
  }

  async function handleUpdateAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAgent) return;
    const check = validateAgentInput({
      name: editName,
      phone: editPhone,
      role: editRole,
      email: editEmail || null,
    });
    if (!check.valid || !check.data) {
      toast.error(check.error || "Invalid agent details.");
      return;
    }
    const dup = findDuplicateAgent(
      agents,
      { phone: check.data.phone, email: check.data.email },
      editingAgent.id
    );
    if (dup) {
      toast.error(dup);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/agents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingAgent.id, ...check.data }),
      });
      const json = await res.json();
      if (!res.ok || !json.agent) {
        toast.error(json.error || "Failed to update agent");
        return;
      }
      setAgents((prev) =>
        prev.map((a) => (a.id === editingAgent.id ? (json.agent as Agent) : a))
      );
      setEditingAgent(null);
      toast.success("Agent details saved");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(agent: Agent) {
    const supabase = createClient();
    const { error } = await supabase
      .from("agents")
      .update({ is_active: !agent.is_active })
      .eq("id", agent.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setAgents((prev) =>
      prev.map((a) =>
        a.id === agent.id ? { ...a, is_active: !a.is_active } : a
      )
    );
    toast.success(
      `${agent.name} ${!agent.is_active ? "activated" : "deactivated"}`
    );
    router.refresh();
  }

  async function handleDelete(agent: Agent) {
    const supabase = createClient();
    const { error } = await supabase.from("agents").delete().eq("id", agent.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setAgents((prev) => prev.filter((a) => a.id !== agent.id));
    toast.success(`Removed ${agent.name}`);
    router.refresh();
  }

  const topPerformer = summaries[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Sales Agents & Activity Tracker
          </h1>
          <p className="text-sm text-muted-foreground">
            Create unique advisors, monitor live calls & visits, and inspect
            individual performance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-card p-0.5">
            <Button
              size="sm"
              variant={activeTab === "roster" ? "default" : "ghost"}
              onClick={() => setActiveTab("roster")}
            >
              <Users className="h-3.5 w-3.5" />
              Agents ({agents.length})
            </Button>
            <Button
              size="sm"
              variant={activeTab === "activity" ? "default" : "ghost"}
              onClick={() => setActiveTab("activity")}
            >
              <ActivityIcon className="h-3.5 w-3.5" />
              Live Activity ({feed.length})
            </Button>
          </div>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Agent
          </Button>
        </div>
      </div>

      {/* Top Performer Banner */}
      {topPerformer && (
        <Card className="border-amber-300/70 bg-gradient-to-r from-amber-50/80 via-indigo-50/40 to-card dark:border-amber-900/50 dark:from-amber-950/30 dark:via-indigo-950/20">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Best Performing Agent
                </p>
                <p className="text-lg font-bold">{topPerformer.agent.name}</p>
                <p className="text-xs text-muted-foreground">
                  {topPerformer.agent.role} • {topPerformer.callsCount} calls •{" "}
                  {topPerformer.visitsDone} visits done
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <div>
                <p className="text-[11px] text-muted-foreground">Deals Won</p>
                <p className="font-bold">{topPerformer.dealsWon}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Revenue</p>
                <p className="font-bold text-indigo-600 dark:text-indigo-400">
                  {formatINRCompact(topPerformer.revenue)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Commission</p>
                <p className="font-bold text-emerald-600 dark:text-emerald-400">
                  {formatINRCompact(topPerformer.commission)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 1: AGENTS ROSTER + PERFORMANCE CARDS */}
      {activeTab === "roster" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {summaries.map((item, idx) => (
            <Card key={item.agent.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={idx === 0 ? "default" : "secondary"}
                        className="font-mono text-[10px]"
                      >
                        #{idx + 1}
                      </Badge>
                      <CardTitle className="truncate text-base">
                        {item.agent.name}
                      </CardTitle>
                      <Badge variant="secondary">{item.agent.role}</Badge>
                      {!item.agent.is_active && (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </div>
                    <CardDescription className="mt-1 font-mono text-xs">
                      {formatIndianPhoneDisplay(item.agent.phone)}
                      {item.agent.email ? ` • ${item.agent.email}` : ""}
                    </CardDescription>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => openEdit(item.agent)}
                      title="Edit agent"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDelete(item.agent)}
                      title="Delete agent"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
                  <div className="rounded-lg border bg-muted/30 p-2">
                    <p className="text-[10px] text-muted-foreground">Leads</p>
                    <p className="text-sm font-bold">{item.assignedLeads}</p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-2">
                    <p className="text-[10px] text-rose-600">Hot</p>
                    <p className="text-sm font-bold text-rose-600">
                      {item.hotLeads}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-2">
                    <p className="text-[10px] text-muted-foreground">Calls</p>
                    <p className="text-sm font-bold">{item.callsCount}</p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-2">
                    <p className="text-[10px] text-muted-foreground">Visits</p>
                    <p className="text-sm font-bold">
                      {item.visitsDone}/{item.visitsDone + item.visitsScheduled}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-2">
                    <p className="text-[10px] text-muted-foreground">Won</p>
                    <p className="text-sm font-bold text-emerald-600">
                      {item.dealsWon}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-2">
                    <p className="text-[10px] text-muted-foreground">Rev.</p>
                    <p className="text-xs font-bold">
                      {formatINRCompact(item.revenue)}
                    </p>
                  </div>
                </div>

                {/* Recent Agent Activity Preview */}
                <div className="space-y-1.5 rounded-xl border bg-muted/20 p-3">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="font-semibold uppercase tracking-wider">
                      Recent Activity
                    </span>
                    <span>
                      {item.lastActivityAt
                        ? formatRelativeTime(item.lastActivityAt)
                        : "No recent activity"}
                    </span>
                  </div>
                  {item.recentActivities.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No logged calls or visits yet.
                    </p>
                  ) : (
                    item.recentActivities.slice(0, 2).map((act) => (
                      <div
                        key={act.id}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <span className="truncate">
                          <strong className="capitalize">{act.type}:</strong>{" "}
                          {act.leadName} — {act.content}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {formatRelativeTime(act.createdAt)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleActive(item.agent)}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    {item.agent.is_active ? "Active" : "Inactive"}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setSelectedSummary(item)}
                  >
                    View Activity Log ({item.recentActivities.length})
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* TAB 2: LIVE ACTIVITY FEED ACROSS AGENTS */}
      {activeTab === "activity" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                What Agents Are Doing ({filteredFeed.length})
              </CardTitle>
              <CardDescription>
                Chronological feed of calls, WhatsApps, site visits, and notes
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Select
                value={agentFilter}
                onChange={(e) => setAgentFilter(e.target.value)}
                className="w-40"
              >
                <option value="all">All Agents</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-36"
              >
                <option value="all">All Actions</option>
                <option value="call">Calls</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="visit">Site Visits</option>
                <option value="status_change">Stage Moves</option>
                <option value="note">Notes</option>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {filteredFeed.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No activities match this filter.
              </p>
            ) : (
              filteredFeed.slice(0, 60).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge variant="secondary">{item.agentName}</Badge>
                      <Badge variant="outline" className="capitalize">
                        {item.type.replace("_", " ")}
                      </Badge>
                      <Link
                        href={`/leads/${item.leadId}`}
                        className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {item.leadName}
                      </Link>
                    </div>
                    <p className="text-sm">{item.content}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatRelativeTime(item.createdAt)} •{" "}
                    {format(new Date(item.createdAt), "dd MMM, hh:mm a")}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Quick Create Unique Agent */}
      <QuickCreateAgentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(agent) => {
          setAgents((prev) =>
            prev.some((a) => a.id === agent.id) ? prev : [...prev, agent]
          );
        }}
      />

      {/* Agent Detail Activity Modal */}
      <Dialog
        open={selectedSummary !== null}
        onOpenChange={(o) => {
          if (!o) setSelectedSummary(null);
        }}
      >
        <DialogContent
          onClose={() => setSelectedSummary(null)}
          className="max-w-xl"
        >
          <DialogHeader>
            <DialogTitle>{selectedSummary?.agent.name} — Activity Log</DialogTitle>
            <DialogDescription>
              {selectedSummary?.callsCount} calls •{" "}
              {selectedSummary?.whatsappCount} WhatsApps •{" "}
              {selectedSummary?.visitsDone} visits done •{" "}
              {selectedSummary?.dealsWon} deals won
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] space-y-2.5 overflow-y-auto">
            {selectedSummary?.recentActivities.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No activities logged for this agent yet.
              </p>
            ) : (
              selectedSummary?.recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="rounded-xl border bg-muted/20 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/leads/${act.leadId}`}
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {act.leadName}
                    </Link>
                    <span className="text-muted-foreground">
                      {formatRelativeTime(act.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm">{act.content}</p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Agent Modal */}
      <Dialog
        open={editingAgent !== null}
        onOpenChange={(o) => {
          if (!o) setEditingAgent(null);
        }}
      >
        <DialogContent
          onClose={() => setEditingAgent(null)}
          className="max-w-md"
        >
          <DialogHeader>
            <DialogTitle>Edit Agent Details</DialogTitle>
            <DialogDescription>
              Mobile number and email must remain unique across your team.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateAgent} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Unique Indian Mobile *</Label>
              <Input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
              >
                <option value="Sales Executive">Sales Executive</option>
                <option value="Senior Advisor">Senior Advisor</option>
                <option value="Sales Manager">Sales Manager</option>
                <option value="Site Visit Specialist">
                  Site Visit Specialist
                </option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Email (Unique, Optional)</Label>
              <Input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingAgent(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
