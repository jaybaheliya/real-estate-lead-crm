"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageCircle,
  Plus,
  Trash2,
  User,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { ScheduleVisitDialog } from "@/components/visits/schedule-visit-dialog";
import { cn } from "@/lib/format";
import { toWhatsAppDigits } from "@/lib/phone";
import { createClient } from "@/lib/supabase/client";
import { recalculateAndSaveLeadScore } from "@/lib/lead-scoring";
import type {
  Agent,
  Lead,
  Project,
  SiteVisitStatus,
  SiteVisitWithDetails,
  Unit,
} from "@/types/database";

const VISIT_STATUS_BADGE: Record<SiteVisitStatus, string> = {
  scheduled:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300",
  done: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300",
  "no-show":
    "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300",
};

export function VisitsClient({
  initialVisits,
  leads,
  projects,
  units,
  agents,
}: {
  initialVisits: SiteVisitWithDetails[];
  leads: Pick<Lead, "id" | "name" | "phone" | "project_interest">[];
  projects: Pick<Project, "id" | "name" | "location">[];
  units: Pick<Unit, "id" | "project_id" | "unit_no" | "bhk" | "status">[];
  agents: Agent[];
}) {
  const router = useRouter();
  const [visits, setVisits] = React.useState(initialVisits);
  const [viewMode, setViewMode] = React.useState<"week" | "month">("week");
  const [cursorDate, setCursorDate] = React.useState(() => new Date());
  const [selectedDay, setSelectedDay] = React.useState<Date | null>(null);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [dialogOpen, setDialogOpen] = React.useState(false);

  React.useEffect(() => {
    setVisits(initialVisits);
  }, [initialVisits]);

  const calendarDays = React.useMemo(() => {
    if (viewMode === "week") {
      const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
      const end = endOfWeek(cursorDate, { weekStartsOn: 1 });
      return eachDayOfInterval({ start, end });
    }
    const monthStart = startOfMonth(cursorDate);
    const monthEnd = endOfMonth(cursorDate);
    const start = startOfWeek(monthStart, { weekStartsOn: 1 });
    const end = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [viewMode, cursorDate]);

  const filteredVisits = React.useMemo(() => {
    return visits.filter((v) => {
      if (statusFilter !== "all" && v.status !== statusFilter) return false;
      if (selectedDay && !isSameDay(new Date(v.scheduled_at), selectedDay)) {
        return false;
      }
      return true;
    });
  }, [visits, statusFilter, selectedDay]);

  async function handleStatusChange(
    visit: SiteVisitWithDetails,
    nextStatus: SiteVisitStatus
  ) {
    setVisits((prev) =>
      prev.map((v) => (v.id === visit.id ? { ...v, status: nextStatus } : v))
    );
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("site_visits")
      .update({ status: nextStatus })
      .eq("id", visit.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await supabase.from("activities").insert({
      lead_id: visit.lead_id,
      type: "visit",
      content: `Site visit marked ${nextStatus.toUpperCase()} (${
        visit.project?.name || "Project"
      })`,
      created_by: user?.email || "Visit Scheduler",
    });

    await recalculateAndSaveLeadScore(supabase, visit.lead_id);
    toast.success(`Visit marked ${nextStatus}`);
    router.refresh();
  }

  async function handleDeleteVisit(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("site_visits").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setVisits((prev) => prev.filter((v) => v.id !== id));
    toast.success("Site visit removed");
    router.refresh();
  }

  function stepPrev() {
    setCursorDate((d) =>
      viewMode === "week" ? subWeeks(d, 1) : subMonths(d, 1)
    );
  }
  function stepNext() {
    setCursorDate((d) =>
      viewMode === "week" ? addWeeks(d, 1) : addMonths(d, 1)
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Site Visit Scheduler
          </h1>
          <p className="text-sm text-muted-foreground">
            Week & month calendar with one-click WhatsApp confirmations and
            reminders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-card p-0.5">
            <Button
              size="sm"
              variant={viewMode === "week" ? "default" : "ghost"}
              onClick={() => setViewMode("week")}
            >
              Week
            </Button>
            <Button
              size="sm"
              variant={viewMode === "month" ? "default" : "ghost"}
              onClick={() => setViewMode("month")}
            >
              Month
            </Button>
          </div>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Schedule Visit
          </Button>
        </div>
      </div>

      {/* Calendar Grid */}
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={stepPrev}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <CardTitle className="min-w-[160px] text-center text-base">
              {viewMode === "week"
                ? `${format(calendarDays[0], "dd MMM")} – ${format(
                    calendarDays[calendarDays.length - 1],
                    "dd MMM yyyy"
                  )}`
                : format(cursorDate, "MMMM yyyy")}
            </CardTitle>
            <Button variant="outline" size="icon" onClick={stepNext}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setCursorDate(new Date());
                setSelectedDay(null);
              }}
            >
              Today
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {selectedDay && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedDay(null)}
              >
                Showing {format(selectedDay, "dd MMM")} (Clear)
              </Button>
            )}
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-36"
            >
              <option value="all">All Statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="done">Done</option>
              <option value="no-show">No-Show</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((day) => {
              const dayVisits = visits.filter((v) =>
                isSameDay(new Date(v.scheduled_at), day)
              );
              const isTodayDay = isSameDay(day, new Date());
              const isSelected = selectedDay && isSameDay(day, selectedDay);
              const inMonth =
                viewMode === "week" || isSameMonth(day, cursorDate);

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() =>
                    setSelectedDay((prev) =>
                      prev && isSameDay(prev, day) ? null : day
                    )
                  }
                  className={cn(
                    "flex min-w-0 flex-col items-start overflow-hidden rounded-xl border p-1 sm:p-1.5 text-left transition-colors hover:border-indigo-400",
                    viewMode === "week"
                      ? "min-h-[76px] sm:min-h-[115px]"
                      : "min-h-[60px] sm:min-h-[84px]",
                    !inMonth && "opacity-40",
                    isTodayDay &&
                      "border-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/30",
                    isSelected && "ring-2 ring-indigo-500"
                  )}
                >
                  <span
                    className={cn(
                      "mb-1 inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-full text-[11px] sm:text-xs font-semibold",
                      isTodayDay && "bg-indigo-600 text-white"
                    )}
                  >
                    {format(day, "d")}
                  </span>
                  {/* Mobile dot indicators */}
                  {dayVisits.length > 0 && (
                    <div className="flex flex-wrap gap-1 sm:hidden">
                      {dayVisits.slice(0, 4).map((v) => (
                        <span
                          key={v.id}
                          className={cn(
                            "h-2 w-2 rounded-full",
                            v.status === "done"
                              ? "bg-emerald-500"
                              : v.status === "no-show"
                              ? "bg-red-500"
                              : "bg-indigo-500"
                          )}
                        />
                      ))}
                    </div>
                  )}
                  {/* Desktop pill labels */}
                  <div className="hidden w-full space-y-1 sm:block">
                    {dayVisits.slice(0, viewMode === "week" ? 4 : 2).map((v) => (
                      <div
                        key={v.id}
                        className={cn(
                          "truncate rounded px-1.5 py-0.5 text-[10px] font-medium",
                          VISIT_STATUS_BADGE[v.status]
                        )}
                      >
                        {format(new Date(v.scheduled_at), "HH:mm")}{" "}
                        {v.lead?.name}
                      </div>
                    ))}
                    {dayVisits.length > (viewMode === "week" ? 4 : 2) && (
                      <span className="block px-1 text-[10px] text-muted-foreground">
                        +{dayVisits.length - (viewMode === "week" ? 4 : 2)} more
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Visit List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarIcon className="h-4 w-4 text-indigo-600" />
            Visits ({filteredVisits.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {filteredVisits.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No site visits match this view. Click &quot;Schedule Visit&quot;
              to book one.
            </p>
          ) : (
            filteredVisits.map((v) => {
              const dt = new Date(v.scheduled_at);
              const confirmMsg = encodeURIComponent(
                `Hi ${v.lead?.name || "there"}, your site visit for ${
                  v.project?.name || v.lead?.project_interest || "our project"
                } is confirmed for ${format(
                  dt,
                  "EEEE, dd MMM yyyy 'at' hh:mm a"
                )}.${
                  v.agent?.name ? ` ${v.agent.name} will assist you.` : ""
                } Reply if you need location pins!`
              );
              const reminderMsg = encodeURIComponent(
                `Hi ${v.lead?.name || "there"}, friendly reminder for your upcoming site visit at ${
                  v.project?.name || "our project"
                } on ${format(
                  dt,
                  "dd MMM 'at' hh:mm a"
                )}. Looking forward to hosting you!`
              );

              return (
                <div
                  key={v.id}
                  className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-3.5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/leads/${v.lead_id}`}
                        className="font-semibold hover:text-indigo-600"
                      >
                        {v.lead?.name || "Lead"}
                      </Link>
                      <Badge
                        variant="outline"
                        className={cn(
                          "capitalize",
                          VISIT_STATUS_BADGE[v.status]
                        )}
                      >
                        {v.status}
                      </Badge>
                      {v.unit && (
                        <Badge variant="secondary">
                          Unit {v.unit.unit_no} ({v.unit.bhk})
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {format(dt, "dd MMM yyyy, hh:mm a")}
                      </span>
                      <span>
                        {v.project?.name ||
                          v.lead?.project_interest ||
                          "Project TBD"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3.5 w-3.5" />
                        {v.agent?.name || "Unassigned"}
                      </span>
                    </div>
                    {v.notes && (
                      <p className="text-xs text-muted-foreground">{v.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={`https://wa.me/${toWhatsAppDigits(
                        v.lead?.phone
                      )}?text=${confirmMsg}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Confirm
                    </a>
                    <a
                      href={`https://wa.me/${toWhatsAppDigits(
                        v.lead?.phone
                      )}?text=${reminderMsg}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border bg-card px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                      Remind
                    </a>
                    {v.status !== "done" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusChange(v, "done")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Done
                      </Button>
                    )}
                    {v.status !== "no-show" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusChange(v, "no-show")}
                      >
                        <XCircle className="h-3.5 w-3.5 text-red-500" />
                        No-Show
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteVisit(v.id)}
                      aria-label="Delete site visit"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <ScheduleVisitDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        leads={leads}
        projects={projects}
        units={units}
        agents={agents}
      />
    </div>
  );
}
