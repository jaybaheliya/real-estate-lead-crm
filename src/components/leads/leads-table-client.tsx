"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Filter,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  LeadScoreBadge,
  SourceBadge,
  StatusBadge,
} from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { NewLeadDialog } from "@/components/new-lead-dialog";
import {
  formatBudgetRange,
  formatRelativeTime,
  isFollowupOverdue,
  renderWhatsAppTemplate,
} from "@/lib/format";
import { isNoContactIn48Hours } from "@/lib/lead-scoring";
import { formatIndianPhoneDisplay, toWhatsAppDigits } from "@/lib/phone";
import {
  buildLeadsWorkbook,
  downloadWorkbookInBrowser,
} from "@/lib/export-excel";
import { createClient } from "@/lib/supabase/client";
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  type Agent,
  type LeadStatus,
  type LeadWithAgent,
} from "@/types/database";

interface LeadsTableClientProps {
  initialLeads: LeadWithAgent[];
  agents: Agent[];
  defaultWhatsappTemplate: string;
}

export function LeadsTableClient({
  initialLeads,
  agents,
  defaultWhatsappTemplate,
}: LeadsTableClientProps) {
  const router = useRouter();
  const [leads, setLeads] = React.useState<LeadWithAgent[]>(initialLeads);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [sourceFilter, setSourceFilter] = React.useState<string>("all");
  const [agentFilter, setAgentFilter] = React.useState<string>("all");
  const [campaignFilter, setCampaignFilter] = React.useState<string>("all");
  const [dateFilter, setDateFilter] = React.useState<string>("all");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [bulkAgentId, setBulkAgentId] = React.useState<string>("");
  const [bulkStatus, setBulkStatus] = React.useState<string>("");
  const [bulkLoading, setBulkLoading] = React.useState(false);
  const [newLeadOpen, setNewLeadOpen] = React.useState(false);
  const [filtersExpanded, setFiltersExpanded] = React.useState(false);
  const [deleteTargetIds, setDeleteTargetIds] = React.useState<string[] | null>(
    null
  );
  const [deleting, setDeleting] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);

  React.useEffect(() => {
    setLeads(initialLeads);
  }, [initialLeads]);

  const campaigns = React.useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => {
      if (l.campaign_name) set.add(l.campaign_name);
    });
    return Array.from(set).sort();
  }, [leads]);

  const filteredLeads = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();

    return leads.filter((lead) => {
      if (statusFilter !== "all" && lead.status !== statusFilter) return false;
      if (sourceFilter !== "all" && lead.source !== sourceFilter) return false;
      if (agentFilter === "unassigned" && lead.assigned_to !== null) return false;
      if (
        agentFilter !== "all" &&
        agentFilter !== "unassigned" &&
        lead.assigned_to !== agentFilter
      ) {
        return false;
      }
      if (campaignFilter !== "all" && lead.campaign_name !== campaignFilter) {
        return false;
      }

      if (dateFilter !== "all") {
        const createdMs = new Date(lead.created_at).getTime();
        const dayMs = 86_400_000;
        if (dateFilter === "today") {
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          if (createdMs < todayStart.getTime()) return false;
        } else if (dateFilter === "7d") {
          if (now - createdMs > 7 * dayMs) return false;
        } else if (dateFilter === "30d") {
          if (now - createdMs > 30 * dayMs) return false;
        }
      }

      if (q) {
        const haystack = [
          lead.name,
          lead.phone,
          lead.email,
          lead.project_interest,
          lead.location_pref,
          lead.campaign_name,
          lead.bhk,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    leads,
    search,
    statusFilter,
    sourceFilter,
    agentFilter,
    campaignFilter,
    dateFilter,
  ]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    statusFilter,
    sourceFilter,
    agentFilter,
    campaignFilter,
    dateFilter,
    pageSize,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLeads = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredLeads.slice(start, start + pageSize);
  }, [filteredLeads, safePage, pageSize]);

  const allPageSelected =
    paginatedLeads.length > 0 &&
    paginatedLeads.every((l) => selectedIds.has(l.id));

  function toggleSelectAll() {
    if (allPageSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        paginatedLeads.forEach((l) => next.delete(l.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        paginatedLeads.forEach((l) => next.add(l.id));
        return next;
      });
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleBulkAssign() {
    if (!bulkAgentId || selectedIds.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selectedIds);
    const targetAgentId = bulkAgentId === "unassign" ? null : bulkAgentId;
    const agentName =
      agents.find((a) => a.id === targetAgentId)?.name || "Unassigned";

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase
        .from("leads")
        .update({ assigned_to: targetAgentId })
        .in("id", ids);

      if (error) {
        toast.error(error.message);
        return;
      }

      await supabase.from("activities").insert(
        ids.map((id) => ({
          lead_id: id,
          type: "note",
          content: `Lead assigned to ${agentName} (bulk action)`,
          created_by: user?.email || "CRM User",
        }))
      );

      toast.success(`Assigned ${ids.length} lead(s) to ${agentName}`);
      setSelectedIds(new Set());
      setBulkAgentId("");
      router.refresh();
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleBulkStatusChange() {
    if (!bulkStatus || selectedIds.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selectedIds);
    const nextStatus = bulkStatus as LeadStatus;
    const statusLabel =
      LEAD_STATUSES.find((s) => s.value === nextStatus)?.label || nextStatus;

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase
        .from("leads")
        .update({ status: nextStatus })
        .in("id", ids);

      if (error) {
        toast.error(error.message);
        return;
      }

      await supabase.from("activities").insert(
        ids.map((id) => ({
          lead_id: id,
          type: "status_change",
          content: `Status updated to ${statusLabel} (bulk action)`,
          created_by: user?.email || "CRM User",
        }))
      );

      toast.success(`Updated ${ids.length} lead(s) to ${statusLabel}`);
      setSelectedIds(new Set());
      setBulkStatus("");
      router.refresh();
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTargetIds || deleteTargetIds.length === 0) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("leads")
        .delete()
        .in("id", deleteTargetIds);

      if (error) {
        toast.error(error.message);
        return;
      }

      const deletedSet = new Set(deleteTargetIds);
      setLeads((prev) => prev.filter((l) => !deletedSet.has(l.id)));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        deleteTargetIds.forEach((id) => next.delete(id));
        return next;
      });
      toast.success(
        `Deleted ${deleteTargetIds.length} lead${
          deleteTargetIds.length > 1 ? "s" : ""
        }`
      );
      setDeleteTargetIds(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  function handleExportCsv() {
    const exportRows =
      selectedIds.size > 0
        ? filteredLeads.filter((l) => selectedIds.has(l.id))
        : filteredLeads;

    if (exportRows.length === 0) {
      toast.error("No leads match the current filters to export.");
      return;
    }

    const headers = [
      "Name",
      "Phone",
      "Email",
      "Source",
      "Status",
      "Project",
      "BHK",
      "Location",
      "Budget Min (INR)",
      "Budget Max (INR)",
      "Campaign",
      "Assigned Agent",
      "Next Followup",
      "Created At",
    ];

    const escapeCsv = (val: unknown) => {
      const str = val === null || val === undefined ? "" : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const lines = [
      headers.join(","),
      ...exportRows.map((l) =>
        [
          l.name,
          l.phone,
          l.email,
          l.source,
          l.status,
          l.project_interest,
          l.bhk,
          l.location_pref,
          l.budget_min,
          l.budget_max,
          l.campaign_name,
          l.agent?.name || "",
          l.next_followup_at || "",
          l.created_at,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `propflow-leads-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${exportRows.length} lead(s) to CSV`);
  }

  function handleExportExcel() {
    const exportRows =
      selectedIds.size > 0
        ? filteredLeads.filter((l) => selectedIds.has(l.id))
        : filteredLeads;

    if (exportRows.length === 0) {
      toast.error("No leads match the current filters to export.");
      return;
    }

    const wb = buildLeadsWorkbook(exportRows);
    downloadWorkbookInBrowser(
      wb,
      `propflow-leads-${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    toast.success(`Exported ${exportRows.length} lead(s) to Excel (.xlsx)`);
  }

  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setSourceFilter("all");
    setAgentFilter("all");
    setCampaignFilter("all");
    setDateFilter("all");
  }

  const hasActiveFilters =
    search !== "" ||
    statusFilter !== "all" ||
    sourceFilter !== "all" ||
    agentFilter !== "all" ||
    campaignFilter !== "all" ||
    dateFilter !== "all";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leads Directory</h1>
          <p className="text-sm text-muted-foreground">
            Showing {filteredLeads.length} of {leads.length} total leads
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <a
            href="/api/export?scope=all"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-card px-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <Download className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            Full CRM (.xlsx)
          </a>
          <Button size="sm" onClick={() => setNewLeadOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Lead
          </Button>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search name, phone, project, location, campaign..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-9 md:hidden"
              onClick={() => setFiltersExpanded((v) => !v)}
            >
              <Filter className="h-4 w-4" />
              Filters
            </Button>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9"
                onClick={clearFilters}
              >
                <X className="h-4 w-4" />
                Reset
              </Button>
            )}
          </div>

          <div
            className={`grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5 ${
              filtersExpanded ? "grid" : "hidden md:grid"
            }`}
          >
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="all">All Statuses</option>
              {LEAD_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>

            <Select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter by source"
            >
              <option value="all">All Sources</option>
              {LEAD_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </Select>

            <Select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              aria-label="Filter by agent"
            >
              <option value="all">All Agents</option>
              <option value="unassigned">Unassigned</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>

            <Select
              value={campaignFilter}
              onChange={(e) => setCampaignFilter(e.target.value)}
              aria-label="Filter by campaign"
            >
              <option value="all">All Campaigns</option>
              {campaigns.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>

            <Select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
            >
              <option value="all">Any Date</option>
              <option value="today">Created Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <Card className="sticky top-16 z-20 border-indigo-300 bg-indigo-50/95 p-3 shadow-md backdrop-blur-md dark:border-indigo-800 dark:bg-indigo-950/90 md:top-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Badge>{selectedIds.size} selected</Badge>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-xs text-muted-foreground underline hover:text-foreground"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Select
                  value={bulkAgentId}
                  onChange={(e) => setBulkAgentId(e.target.value)}
                  className="h-8 w-40 text-xs"
                >
                  <option value="">Assign agent...</option>
                  <option value="unassign">Unassign</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!bulkAgentId || bulkLoading}
                  onClick={handleBulkAssign}
                >
                  {bulkLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Assign"
                  )}
                </Button>
              </div>

              <div className="flex items-center gap-1.5">
                <Select
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value)}
                  className="h-8 w-40 text-xs"
                >
                  <option value="">Change status...</option>
                  {LEAD_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  disabled={!bulkStatus || bulkLoading}
                  onClick={handleBulkStatusChange}
                >
                  {bulkLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Update"
                  )}
                </Button>
              </div>

              <Button
                size="sm"
                variant="destructive"
                disabled={bulkLoading}
                onClick={() => setDeleteTargetIds(Array.from(selectedIds))}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete ({selectedIds.size})
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Empty State */}
      {filteredLeads.length === 0 ? (
        <EmptyState
          icon={Users}
          title={hasActiveFilters ? "No matching leads" : "No leads yet"}
          description={
            hasActiveFilters
              ? "Try clearing or adjusting your search and filter criteria."
              : "Add your first lead manually, import an Excel/CSV sheet, or connect Meta Lead Ads."
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear All Filters
              </Button>
            ) : (
              <Button onClick={() => setNewLeadOpen(true)}>
                <Plus className="h-4 w-4" />
                Add First Lead
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allPageSelected}
                      onCheckedChange={toggleSelectAll}
                      ariaLabel="Select all leads on this page"
                    />
                  </TableHead>
                  <TableHead>Lead</TableHead>
                  <TableHead>Requirement & Budget</TableHead>
                  <TableHead>Source / Campaign</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead>Follow-up</TableHead>
                  <TableHead className="text-right">Quick Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedLeads.map((lead) => {
                  const selected = selectedIds.has(lead.id);
                  const overdue = isFollowupOverdue(
                    lead.next_followup_at,
                    lead.status
                  );
                  const noContact48h = isNoContactIn48Hours(lead);
                  const waText = encodeURIComponent(
                    renderWhatsAppTemplate(defaultWhatsappTemplate, {
                      name: lead.name,
                      project: lead.project_interest,
                      bhk: lead.bhk,
                      location: lead.location_pref,
                      agent: lead.agent?.name,
                    })
                  );
                  return (
                    <TableRow
                      key={lead.id}
                      data-state={selected ? "selected" : undefined}
                    >
                      <TableCell>
                        <Checkbox
                          checked={selected}
                          onCheckedChange={() => toggleOne(lead.id)}
                          ariaLabel={`Select ${lead.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/leads/${lead.id}`}
                          className="group block"
                        >
                          <p className="font-semibold text-foreground group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                            {lead.name}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {formatIndianPhoneDisplay(lead.phone)}
                          </p>
                        </Link>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <LeadScoreBadge
                            score={lead.score}
                            tier={lead.score_tier}
                          />
                          {noContact48h && (
                            <Badge
                              variant="destructive"
                              className="px-1.5 py-0 text-[10px]"
                            >
                              No contact 48h
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium">
                          {lead.project_interest || "Any Project"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {[
                            lead.bhk,
                            lead.location_pref,
                            formatBudgetRange(lead.budget_min, lead.budget_max),
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <SourceBadge source={lead.source} />
                          {lead.campaign_name && (
                            <span className="max-w-[160px] truncate text-[11px] text-muted-foreground">
                              {lead.campaign_name}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={lead.status} />
                      </TableCell>
                      <TableCell className="text-xs">
                        {lead.agent?.name ? (
                          <span className="font-medium">{lead.agent.name}</span>
                        ) : (
                          <span className="text-muted-foreground">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {lead.next_followup_at ? (
                          <span
                            className={
                              overdue
                                ? "font-semibold text-red-600 dark:text-red-400"
                                : "text-muted-foreground"
                            }
                          >
                            {overdue ? "Overdue • " : ""}
                            {formatRelativeTime(lead.next_followup_at)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <a
                            href={`tel:${lead.phone}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-slate-700 hover:bg-accent hover:text-indigo-600 dark:text-slate-200"
                            title="Call Lead"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href={`https://wa.me/${toWhatsAppDigits(
                              lead.phone
                            )}?text=${waText}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
                            title="WhatsApp Lead"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetIds([lead.id])}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:hover:border-red-900 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                            title="Delete Lead"
                            aria-label={`Delete ${lead.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {paginatedLeads.map((lead) => {
              const selected = selectedIds.has(lead.id);
              const overdue = isFollowupOverdue(
                lead.next_followup_at,
                lead.status
              );
              const waText = encodeURIComponent(
                renderWhatsAppTemplate(defaultWhatsappTemplate, {
                  name: lead.name,
                  project: lead.project_interest,
                  bhk: lead.bhk,
                  location: lead.location_pref,
                  agent: lead.agent?.name,
                })
              );

              return (
                <Card
                  key={lead.id}
                  className={`p-4 ${
                    selected ? "border-indigo-500 ring-1 ring-indigo-500" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <Checkbox
                        checked={selected}
                        onCheckedChange={() => toggleOne(lead.id)}
                        ariaLabel={`Select ${lead.name}`}
                        className="mt-1"
                      />
                      <div>
                        <Link
                          href={`/leads/${lead.id}`}
                          className="text-base font-semibold hover:text-indigo-600"
                        >
                          {lead.name}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">
                          {formatIndianPhoneDisplay(lead.phone)}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={lead.status} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <SourceBadge source={lead.source} />
                    <LeadScoreBadge score={lead.score} tier={lead.score_tier} />
                    {isNoContactIn48Hours(lead) && (
                      <Badge variant="destructive" className="text-[10px]">
                        No contact 48h
                      </Badge>
                    )}
                    {lead.project_interest && (
                      <span className="font-medium text-foreground">
                        {lead.project_interest}
                      </span>
                    )}
                    {lead.bhk && <span>• {lead.bhk}</span>}
                    <span>
                      • {formatBudgetRange(lead.budget_min, lead.budget_max)}
                    </span>
                  </div>

                  {lead.next_followup_at && (
                    <div
                      className={`mt-2 flex items-center gap-1.5 text-xs ${
                        overdue
                          ? "font-semibold text-red-600 dark:text-red-400"
                          : "text-muted-foreground"
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      {overdue ? "Overdue: " : "Follow-up: "}
                      {formatRelativeTime(lead.next_followup_at)}
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t pt-3">
                    <span className="text-xs text-muted-foreground">
                      {lead.agent?.name || "Unassigned"}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${lead.phone}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium hover:bg-accent"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Call
                      </a>
                      <a
                        href={`https://wa.me/${toWhatsAppDigits(
                          lead.phone
                        )}?text=${waText}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                      <Link href={`/leads/${lead.id}`}>
                        <Button size="sm" variant="secondary" className="h-8 text-xs">
                          Open
                        </Button>
                      </Link>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        onClick={() => setDeleteTargetIds([lead.id])}
                        aria-label={`Delete ${lead.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Pagination Controls */}
          <Card className="p-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground sm:justify-start">
                <span>
                  Showing{" "}
                  <strong className="text-foreground">
                    {(safePage - 1) * pageSize + 1}
                  </strong>
                  –
                  <strong className="text-foreground">
                    {Math.min(safePage * pageSize, filteredLeads.length)}
                  </strong>{" "}
                  of{" "}
                  <strong className="text-foreground">
                    {filteredLeads.length}
                  </strong>{" "}
                  leads
                </span>
                <div className="flex items-center gap-1.5">
                  <span>Per page:</span>
                  <Select
                    value={String(pageSize)}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="h-8 w-20 text-xs"
                    aria-label="Leads per page"
                  >
                    <option value="10">10</option>
                    <option value="20">20</option>
                    <option value="50">50</option>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(
                      (p) =>
                        p === 1 ||
                        p === totalPages ||
                        Math.abs(p - safePage) <= 1
                    )
                    .map((page, idx, arr) => {
                      const prev = arr[idx - 1];
                      const showEllipsis = prev !== undefined && page - prev > 1;
                      return (
                        <React.Fragment key={page}>
                          {showEllipsis && (
                            <span className="px-1 text-xs text-muted-foreground">
                              …
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant={page === safePage ? "default" : "ghost"}
                            className="h-8 w-8 p-0 text-xs"
                            onClick={() => setCurrentPage(page)}
                          >
                            {page}
                          </Button>
                        </React.Fragment>
                      );
                    })}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        </>
      )}

      <NewLeadDialog
        open={newLeadOpen}
        onOpenChange={setNewLeadOpen}
        agents={agents}
      />

      <Dialog
        open={deleteTargetIds !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTargetIds(null);
        }}
      >
        <DialogContent
          onClose={() => {
            if (!deleting) setDeleteTargetIds(null);
          }}
          className="max-w-md"
        >
          <DialogHeader>
            <DialogTitle>
              Delete{" "}
              {deleteTargetIds && deleteTargetIds.length > 1
                ? `${deleteTargetIds.length} Leads`
                : "Lead"}
              ?
            </DialogTitle>
            <DialogDescription>
              This permanently deletes the selected lead
              {deleteTargetIds && deleteTargetIds.length > 1 ? "s" : ""} and all
              associated activity history. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTargetIds(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete Permanently
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
