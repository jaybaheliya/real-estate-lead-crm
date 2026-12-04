"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";
import {
  AlertCircle,
  Building,
  Clock,
  GripVertical,
  IndianRupee,
  Search,
  User,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { LeadScoreBadge, SourceBadge } from "@/components/ui/status-badge";
import {
  cn,
  formatBudgetRange,
  formatRelativeTime,
  isFollowupOverdue,
} from "@/lib/format";
import {
  isNoContactIn48Hours,
  recalculateAndSaveLeadScore,
} from "@/lib/lead-scoring";
import { CreateDealDialog } from "@/components/deals/create-deal-dialog";
import { createClient } from "@/lib/supabase/client";
import {
  LEAD_STATUSES,
  type Agent,
  type LeadStatus,
  type LeadWithAgent,
  type UnitWithRelations,
} from "@/types/database";

function LeadKanbanCard({
  lead,
  isDraggingOverlay = false,
  onQuickStatusChange,
}: {
  lead: LeadWithAgent;
  isDraggingOverlay?: boolean;
  onQuickStatusChange?: (leadId: string, status: LeadStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: lead.id,
      data: { lead },
    });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const overdue = isFollowupOverdue(lead.next_followup_at, lead.status);
  const noContact48h = isNoContactIn48Hours(lead);

  return (
    <Card
      ref={isDraggingOverlay ? undefined : setNodeRef}
      style={isDraggingOverlay ? undefined : style}
      className={cn(
        "group relative select-none border bg-card p-3.5 transition-all hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-700",
        isDragging && !isDraggingOverlay && "opacity-35",
        isDraggingOverlay && "rotate-1 scale-[1.02] shadow-2xl ring-2 ring-indigo-500"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Link
            href={`/leads/${lead.id}`}
            className="block truncate text-sm font-semibold text-foreground hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            {lead.name}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <SourceBadge source={lead.source} />
            <LeadScoreBadge score={lead.score} tier={lead.score_tier} />
            {overdue && (
              <Badge variant="destructive" className="gap-1 px-1.5 py-0 text-[10px]">
                <AlertCircle className="h-2.5 w-2.5" />
                Overdue
              </Badge>
            )}
            {noContact48h && (
              <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                48h+
              </Badge>
            )}
          </div>
        </div>
        <button
          type="button"
          {...listeners}
          {...attributes}
          className="cursor-grab touch-none rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground active:cursor-grabbing"
          aria-label={`Drag ${lead.name}`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5 truncate">
          <Building className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span className="truncate font-medium text-foreground">
            {lead.project_interest || "Project TBD"}
          </span>
          {lead.bhk && <span className="shrink-0">• {lead.bhk}</span>}
        </div>
        <div className="flex items-center gap-1.5">
          <IndianRupee className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
          <span>{formatBudgetRange(lead.budget_min, lead.budget_max)}</span>
        </div>
        <div className="flex items-center gap-1.5 truncate">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {lead.last_activity_content
              ? `${lead.last_activity_content} (${formatRelativeTime(
                  lead.last_activity_at
                )})`
              : `Created ${formatRelativeTime(lead.created_at)}`}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t pt-2.5">
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <User className="h-3 w-3" />
          {lead.agent?.name || "Unassigned"}
        </span>
        {onQuickStatusChange && (
          <select
            value={lead.status}
            onChange={(e) =>
              onQuickStatusChange(lead.id, e.target.value as LeadStatus)
            }
            aria-label={`Move ${lead.name} to stage`}
            className="rounded-md border bg-background px-1.5 py-0.5 text-[11px] text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            {LEAD_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        )}
      </div>
    </Card>
  );
}

function KanbanColumn({
  statusMeta,
  leads,
  onQuickStatusChange,
}: {
  statusMeta: (typeof LEAD_STATUSES)[number];
  leads: LeadWithAgent[];
  onQuickStatusChange: (leadId: string, status: LeadStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: statusMeta.value,
  });

  const totalBudgetMax = leads.reduce(
    (sum, l) => sum + (l.budget_max || l.budget_min || 0),
    0
  );

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex h-full min-h-[420px] w-[290px] shrink-0 flex-col rounded-2xl border border-t-4 bg-muted/40 p-3 transition-colors sm:w-[305px]",
        statusMeta.columnAccent,
        isOver && "border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/30"
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">{statusMeta.label}</h2>
          <Badge variant="secondary" className="px-2 py-0 text-xs">
            {leads.length}
          </Badge>
        </div>
        {totalBudgetMax > 0 && (
          <span className="text-[11px] font-medium text-muted-foreground">
            ₹{(totalBudgetMax / 10_000_000).toFixed(1)} Cr
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
        {leads.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
            Drop leads here
          </div>
        ) : (
          leads.map((lead) => (
            <LeadKanbanCard
              key={lead.id}
              lead={lead}
              onQuickStatusChange={onQuickStatusChange}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function KanbanBoard({
  initialLeads,
  agents,
  units = [],
}: {
  initialLeads: LeadWithAgent[];
  agents: Agent[];
  units?: UnitWithRelations[];
}) {
  const router = useRouter();
  const [leads, setLeads] = React.useState<LeadWithAgent[]>(initialLeads);
  const [activeLead, setActiveLead] = React.useState<LeadWithAgent | null>(null);
  const [search, setSearch] = React.useState("");
  const [agentFilter, setAgentFilter] = React.useState("all");
  const [wonDealLead, setWonDealLead] = React.useState<LeadWithAgent | null>(null);

  React.useEffect(() => {
    setLeads(initialLeads);
  }, [initialLeads]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 6 },
    })
  );

  const filteredLeads = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (agentFilter !== "all") {
        if (agentFilter === "unassigned" && l.assigned_to !== null) return false;
        if (agentFilter !== "unassigned" && l.assigned_to !== agentFilter)
          return false;
      }
      if (q) {
        const text = [l.name, l.project_interest, l.location_pref, l.phone]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [leads, search, agentFilter]);

  async function moveLeadToStatus(leadId: string, newStatus: LeadStatus) {
    const existing = leads.find((l) => l.id === leadId);
    if (!existing || existing.status === newStatus) return;

    const prevStatus = existing.status;
    const statusLabel =
      LEAD_STATUSES.find((s) => s.value === newStatus)?.label || newStatus;

    // Optimistic update
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
    );

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("leads")
      .update({ status: newStatus })
      .eq("id", leadId);

    if (error) {
      // Revert on failure
      setLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, status: prevStatus } : l))
      );
      toast.error(`Failed to move lead: ${error.message}`);
      return;
    }

    await supabase.from("activities").insert({
      lead_id: leadId,
      type: "status_change",
      content: `Moved stage from ${prevStatus} to ${statusLabel}`,
      created_by: user?.email || "Pipeline Board",
    });

    await recalculateAndSaveLeadScore(supabase, leadId);

    toast.success(`${existing.name} moved to ${statusLabel}`);
    if (newStatus === "won") {
      setWonDealLead(existing);
    }
    router.refresh();
  }

  function handleDragStart(event: DragStartEvent) {
    const lead = event.active.data.current?.lead as LeadWithAgent | undefined;
    if (lead) setActiveLead(lead);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveLead(null);
    const { active, over } = event;
    if (!over) return;

    const leadId = String(active.id);
    const targetId = String(over.id);

    const isColumn = LEAD_STATUSES.some((s) => s.value === targetId);
    const targetStatus = isColumn
      ? (targetId as LeadStatus)
      : leads.find((l) => l.id === targetId)?.status;

    if (targetStatus) {
      moveLeadToStatus(leadId, targetStatus);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sales Pipeline</h1>
          <p className="text-sm text-muted-foreground">
            Drag and drop leads across stages or use the stage selector on mobile.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Filter cards..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            className="w-full sm:w-44"
          >
            <option value="all">All Agents</option>
            <option value="unassigned">Unassigned</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {LEAD_STATUSES.map((statusMeta) => {
            const colLeads = filteredLeads.filter(
              (l) => l.status === statusMeta.value
            );
            return (
              <KanbanColumn
                key={statusMeta.value}
                statusMeta={statusMeta}
                leads={colLeads}
                onQuickStatusChange={moveLeadToStatus}
              />
            );
          })}
        </div>

        <DragOverlay>
          {activeLead ? (
            <LeadKanbanCard lead={activeLead} isDraggingOverlay />
          ) : null}
        </DragOverlay>
      </DndContext>

      <CreateDealDialog
        open={wonDealLead !== null}
        onOpenChange={(o) => {
          if (!o) setWonDealLead(null);
        }}
        fixedLead={wonDealLead ?? undefined}
        units={units}
        agents={agents}
      />
    </div>
  );
}
