"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calculator,
  CalendarClock,
  CalendarPlus,
  Home,
  IndianRupee,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  RefreshCw,
  Save,
  Send,
  StickyNote,
  Trash2,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  LeadScoreBadge,
  SourceBadge,
  StatusBadge,
} from "@/components/ui/status-badge";
import { LeadCalculatorDrawer } from "@/components/tools/lead-calculator-drawer";
import { ScheduleVisitDialog } from "@/components/visits/schedule-visit-dialog";
import { CreateDealDialog } from "@/components/deals/create-deal-dialog";
import { DocumentVault } from "@/components/leads/document-vault";
import {
  formatBudgetRange,
  formatINRCompact,
  formatRelativeTime,
  isFollowupOverdue,
  renderWhatsAppTemplate,
} from "@/lib/format";
import { formatIndianPhoneDisplay, toWhatsAppDigits } from "@/lib/phone";
import { findMatchingUnits } from "@/lib/inventory-matcher";
import {
  isNoContactIn48Hours,
  recalculateAndSaveLeadScore,
} from "@/lib/lead-scoring";
import { createClient } from "@/lib/supabase/client";
import {
  LEAD_STATUSES,
  type Activity,
  type ActivityType,
  type Agent,
  type LeadDocument,
  type LeadStatus,
  type LeadWithAgent,
  type Project,
  type UnitWithRelations,
  type WhatsappTemplate,
} from "@/types/database";

interface LeadDetailClientProps {
  initialLead: LeadWithAgent;
  initialActivities: Activity[];
  agents: Agent[];
  templates: WhatsappTemplate[];
  projects?: Pick<Project, "id" | "name" | "location">[];
  units?: UnitWithRelations[];
  initialDocuments?: LeadDocument[];
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60_000);
    return local.toISOString().slice(0, 16);
  } catch {
    return "";
  }
}

const ACTIVITY_ICON: Record<ActivityType, React.ReactNode> = {
  call: <Phone className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />,
  whatsapp: (
    <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
  ),
  note: <StickyNote className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />,
  status_change: (
    <RefreshCw className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
  ),
  visit: <MapPin className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />,
};

export function LeadDetailClient({
  initialLead,
  initialActivities,
  agents,
  templates,
  projects = [],
  units = [],
  initialDocuments = [],
}: LeadDetailClientProps) {
  const router = useRouter();
  const [lead, setLead] = React.useState<LeadWithAgent>(initialLead);
  const [activities, setActivities] =
    React.useState<Activity[]>(initialActivities);
  const [noteType, setNoteType] = React.useState<ActivityType>("note");
  const [noteText, setNoteText] = React.useState("");
  const [followupInput, setFollowupInput] = React.useState(
    toDatetimeLocalValue(initialLead.next_followup_at)
  );
  const [notesEdit, setNotesEdit] = React.useState(initialLead.notes || "");
  const [selectedTemplateId, setSelectedTemplateId] = React.useState(
    templates.find((t) => t.is_default)?.id || templates[0]?.id || ""
  );
  const [savingAction, setSavingAction] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deletingLead, setDeletingLead] = React.useState(false);
  const [calcDrawerOpen, setCalcDrawerOpen] = React.useState(false);
  const [visitDialogOpen, setVisitDialogOpen] = React.useState(false);
  const [dealDialogOpen, setDealDialogOpen] = React.useState(false);

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId)?.message ||
    "Hi {{name}}, thank you for enquiring about {{project}}. When can we connect?";

  const assignedAgent = agents.find((a) => a.id === lead.assigned_to);
  const whatsappPreview = renderWhatsAppTemplate(selectedTemplate, {
    name: lead.name,
    project: lead.project_interest,
    bhk: lead.bhk,
    location: lead.location_pref,
    agent: assignedAgent?.name || "our team",
  });

  const whatsappUrl = `https://wa.me/${toWhatsAppDigits(
    lead.phone
  )}?text=${encodeURIComponent(whatsappPreview)}`;

  const overdue = isFollowupOverdue(lead.next_followup_at, lead.status);
  const noContact48h = isNoContactIn48Hours(lead);

  const matchingUnits = React.useMemo(
    () => findMatchingUnits(lead, units, 4),
    [lead, units]
  );

  async function refreshScore() {
    const supabase = createClient();
    const res = await recalculateAndSaveLeadScore(supabase, lead.id);
    if (res) {
      setLead((prev) => ({
        ...prev,
        score: res.score,
        score_tier: res.tier,
        last_contacted_at: res.lastContactedAt,
      }));
    }
  }

  async function appendActivity(type: ActivityType, content: string) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("activities")
      .insert({
        lead_id: lead.id,
        type,
        content,
        created_by: user?.email || "CRM Agent",
      })
      .select("*")
      .single();

    if (!error && data) {
      setActivities((prev) => [data as Activity, ...prev]);
      await refreshScore();
    }
    return { error };
  }

  async function handleStatusChange(nextStatus: LeadStatus) {
    if (nextStatus === lead.status) return;
    const prevStatus = lead.status;
    const label =
      LEAD_STATUSES.find((s) => s.value === nextStatus)?.label || nextStatus;

    setLead((prev) => ({ ...prev, status: nextStatus }));
    const supabase = createClient();
    const { error } = await supabase
      .from("leads")
      .update({ status: nextStatus })
      .eq("id", lead.id);

    if (error) {
      setLead((prev) => ({ ...prev, status: prevStatus }));
      toast.error(error.message);
      return;
    }

    await appendActivity(
      "status_change",
      `Status changed from ${prevStatus} to ${label}`
    );
    toast.success(`Status updated to ${label}`);

    if (nextStatus === "won") {
      setDealDialogOpen(true);
    }
    router.refresh();
  }

  async function handleAgentChange(agentId: string) {
    const nextAgentId = agentId || null;
    const agentObj = agents.find((a) => a.id === nextAgentId) || null;
    setLead((prev) => ({
      ...prev,
      assigned_to: nextAgentId,
      agent: agentObj,
    }));

    const supabase = createClient();
    const { error } = await supabase
      .from("leads")
      .update({ assigned_to: nextAgentId })
      .eq("id", lead.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await appendActivity(
      "note",
      `Assigned lead to ${agentObj?.name || "Unassigned"}`
    );
    toast.success(`Assigned to ${agentObj?.name || "Unassigned"}`);
    router.refresh();
  }

  async function handleSaveFollowup(e?: React.FormEvent, customIso?: string) {
    e?.preventDefault();
    const iso =
      customIso ??
      (followupInput ? new Date(followupInput).toISOString() : null);

    setSavingAction(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("leads")
        .update({ next_followup_at: iso })
        .eq("id", lead.id);

      if (error) {
        toast.error(error.message);
        return;
      }

      setLead((prev) => ({ ...prev, next_followup_at: iso }));
      if (iso) {
        setFollowupInput(toDatetimeLocalValue(iso));
        await appendActivity(
          "note",
          `Scheduled follow-up for ${format(new Date(iso), "dd MMM yyyy, hh:mm a")}`
        );
        toast.success("Follow-up scheduled");
      } else {
        setFollowupInput("");
        toast.success("Follow-up cleared");
      }
      router.refresh();
    } finally {
      setSavingAction(false);
    }
  }

  async function handleSaveNotes() {
    setSavingAction(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("leads")
        .update({ notes: notesEdit.trim() || null })
        .eq("id", lead.id);

      if (error) {
        toast.error(error.message);
        return;
      }
      setLead((prev) => ({ ...prev, notes: notesEdit.trim() || null }));
      toast.success("Lead notes saved");
    } finally {
      setSavingAction(false);
    }
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingAction(true);
    try {
      const { error } = await appendActivity(noteType, noteText.trim());
      if (error) {
        toast.error(error.message);
        return;
      }
      setNoteText("");
      toast.success("Activity logged & score updated");
      router.refresh();
    } finally {
      setSavingAction(false);
    }
  }

  function handleQuickFollowupPreset(hoursFromNow: number) {
    const target = new Date(Date.now() + hoursFromNow * 3600_000);
    handleSaveFollowup(undefined, target.toISOString());
  }

  async function handleDeleteLead() {
    setDeletingLead(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("leads").delete().eq("id", lead.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Deleted lead ${lead.name}`);
      router.push("/leads");
      router.refresh();
    } finally {
      setDeletingLead(false);
    }
  }

  async function handleDeleteActivity(activityId: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("activities")
      .delete()
      .eq("id", activityId);
    if (error) {
      toast.error(error.message);
      return;
    }
    setActivities((prev) => prev.filter((a) => a.id !== activityId));
    await refreshScore();
    toast.success("Activity deleted");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {/* Overdue / 48h Alert Banner */}
      {(overdue || noContact48h) && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-red-300 bg-red-50/90 px-4 py-3 text-xs text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span className="font-semibold">
            {overdue && noContact48h
              ? "Overdue follow-up & no contact in over 48 hours."
              : overdue
              ? "Follow-up is overdue — please call or message today."
              : "No contact logged in the last 48 hours."}
          </span>
        </div>
      )}

      {/* Top Breadcrumb & Quick Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <Link
            href="/leads"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Leads
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{lead.name}</h1>
            <StatusBadge status={lead.status} />
            <SourceBadge source={lead.source} />
            <LeadScoreBadge score={lead.score} tier={lead.score_tier} />
            {noContact48h && (
              <Badge variant="destructive">No contact in 48h</Badge>
            )}
            {overdue && (
              <Badge variant="destructive" className="gap-1">
                <AlertCircle className="h-3 w-3" />
                Overdue
              </Badge>
            )}
          </div>
          <p className="font-mono text-sm text-muted-foreground">
            {formatIndianPhoneDisplay(lead.phone)}
            {lead.email ? ` • ${lead.email}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`tel:${lead.phone}`}
            onClick={() => {
              appendActivity("call", `Initiated phone call to ${lead.phone}`);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent"
          >
            <Phone className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            Call
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              appendActivity(
                "whatsapp",
                `Sent WhatsApp message: "${whatsappPreview.slice(0, 100)}${
                  whatsappPreview.length > 100 ? "..." : ""
                }"`
              );
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white shadow-sm transition-colors hover:bg-emerald-700"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setVisitDialogOpen(true)}
          >
            <CalendarPlus className="h-3.5 w-3.5 text-amber-600" />
            Schedule Visit
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setCalcDrawerOpen(true)}
          >
            <Calculator className="h-3.5 w-3.5 text-indigo-600" />
            EMI & Cost Sheet
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column: Controls, Property Info, WhatsApp Template */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Stage & Assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Pipeline Status</Label>
                <Select
                  value={lead.status}
                  onChange={(e) =>
                    handleStatusChange(e.target.value as LeadStatus)
                  }
                >
                  {LEAD_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                  Assigned Agent
                </Label>
                <Select
                  value={lead.assigned_to || ""}
                  onChange={(e) => handleAgentChange(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role})
                    </option>
                  ))}
                </Select>
              </div>

              <form
                onSubmit={handleSaveFollowup}
                className="space-y-2 border-t pt-4"
              >
                <Label className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
                  Next Follow-up
                </Label>
                <Input
                  type="datetime-local"
                  value={followupInput}
                  onChange={(e) => setFollowupInput(e.target.value)}
                />
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => handleQuickFollowupPreset(2)}
                  >
                    +2 Hours
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => handleQuickFollowupPreset(24)}
                  >
                    Tomorrow
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => handleQuickFollowupPreset(72)}
                  >
                    +3 Days
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    className="ml-auto h-7 px-3 text-xs"
                    disabled={savingAction}
                  >
                    Save
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Property Requirement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Building2 className="h-4 w-4" /> Project
                </span>
                <span className="text-right font-medium">
                  {lead.project_interest || "—"}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-muted-foreground">Configuration</span>
                <span className="font-medium">{lead.bhk || "—"}</span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-4 w-4" /> Location
                </span>
                <span className="text-right font-medium">
                  {lead.location_pref || "—"}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <IndianRupee className="h-4 w-4" /> Budget
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatBudgetRange(lead.budget_min, lead.budget_max)}
                </span>
              </div>
              {lead.email && (
                <div className="flex items-start justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Mail className="h-4 w-4" /> Email
                  </span>
                  <span className="truncate font-medium">{lead.email}</span>
                </div>
              )}

              {(lead.campaign_name || lead.ad_name || lead.form_name) && (
                <div className="space-y-1.5 border-t pt-3 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                    <Megaphone className="h-3.5 w-3.5" /> Attribution
                  </p>
                  {lead.campaign_name && (
                    <p>
                      <span className="text-muted-foreground">Campaign:</span>{" "}
                      {lead.campaign_name}
                    </p>
                  )}
                  {lead.ad_name && (
                    <p>
                      <span className="text-muted-foreground">Ad:</span>{" "}
                      {lead.ad_name}
                    </p>
                  )}
                  {lead.form_name && (
                    <p>
                      <span className="text-muted-foreground">Form:</span>{" "}
                      {lead.form_name}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2 border-t pt-3">
                <Label htmlFor="lead-notes-edit">Pinned Lead Notes</Label>
                <Textarea
                  id="lead-notes-edit"
                  value={notesEdit}
                  onChange={(e) => setNotesEdit(e.target.value)}
                  rows={3}
                  placeholder="Key buyer preferences..."
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSaveNotes}
                  disabled={savingAction}
                  className="w-full"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Notes
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">WhatsApp Quick Send</CardTitle>
              <CardDescription>
                Choose a prefilled template to open WhatsApp directly.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
              >
                {templates.length === 0 ? (
                  <option value="">Default Introduction</option>
                ) : (
                  templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.category})
                    </option>
                  ))
                )}
              </Select>
              <div className="rounded-xl border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
                {whatsappPreview}
              </div>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  appendActivity(
                    "whatsapp",
                    `Sent WhatsApp template: "${whatsappPreview.slice(0, 100)}..."`
                  );
                }}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Open in WhatsApp
              </a>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Matching Units, Log Activity, Timeline, Document Vault */}
        <div className="min-w-0 space-y-5 lg:col-span-2">
          {/* Matching Inventory Units */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Home className="h-4 w-4 text-indigo-600" />
                  Matching Inventory Units ({matchingUnits.length})
                </CardTitle>
                <CardDescription>
                  Available units matched by budget, BHK & project preference
                </CardDescription>
              </div>
              <Link href="/inventory">
                <Button variant="ghost" size="sm" className="text-xs">
                  View Inventory
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {matchingUnits.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No matching available units found for this lead&apos;s
                  criteria.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {matchingUnits.map(({ unit, reasons }) => {
                    const shareText = encodeURIComponent(
                      `Hi ${lead.name}, here is a matching ${unit.bhk} residence at ${unit.project?.name} (${unit.project?.location}):\n• Unit: ${unit.unit_no} (${unit.tower?.name}, Floor ${unit.floor})\n• Carpet Area: ${unit.carpet_area} sq.ft (${unit.facing} facing)\n• Price: ${formatINRCompact(
                        unit.price
                      )}\nWould you like me to share the floor plan or book a site visit?`
                    );
                    return (
                      <div
                        key={unit.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border bg-muted/20 p-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              href={`/inventory/${unit.id}`}
                              className="font-semibold hover:text-indigo-600"
                            >
                              {unit.project?.name} • {unit.unit_no}
                            </Link>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">
                              {formatINRCompact(unit.price)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {unit.bhk} • {unit.carpet_area} sq.ft • Floor{" "}
                            {unit.floor} • {unit.facing}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {reasons.map((r) => (
                              <Badge
                                key={r}
                                variant="secondary"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {r}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        <a
                          href={`https://wa.me/${toWhatsAppDigits(
                            lead.phone
                          )}?text=${shareText}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() =>
                            appendActivity(
                              "whatsapp",
                              `Shared unit ${unit.unit_no} (${unit.project?.name}) on WhatsApp`
                            )
                          }
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Share on WhatsApp
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Log Activity / Add Note</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddActivity} className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { value: "note", label: "Note" },
                      { value: "call", label: "Call Log" },
                      { value: "whatsapp", label: "WhatsApp" },
                      { value: "visit", label: "Site Visit" },
                    ] as { value: ActivityType; label: string }[]
                  ).map((item) => (
                    <Button
                      key={item.value}
                      type="button"
                      size="sm"
                      variant={noteType === item.value ? "default" : "outline"}
                      onClick={() => setNoteType(item.value)}
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
                <Textarea
                  placeholder="Write call outcome, buyer feedback, site visit notes..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  rows={3}
                  required
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={savingAction || !noteText.trim()}
                  >
                    {savingAction ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Log Activity
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Activity Timeline ({activities.length})
              </CardTitle>
              <CardDescription>
                Every call, WhatsApp message, note, and pipeline transition.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No activities logged yet. Add a note or log a call above.
                </p>
              ) : (
                <div className="relative space-y-5 pl-6 before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-px before:bg-border">
                  {activities.map((act) => (
                    <div key={act.id} className="relative">
                      <div className="absolute -left-6 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border bg-card shadow-sm">
                        {ACTIVITY_ICON[act.type]}
                      </div>
                      <div className="rounded-xl border bg-muted/25 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {act.type.replace("_", " ")}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-muted-foreground">
                              {formatRelativeTime(act.created_at)} •{" "}
                              {format(
                                new Date(act.created_at),
                                "dd MMM, hh:mm a"
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteActivity(act.id)}
                              className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                              title="Delete activity"
                              aria-label="Delete activity"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed">
                          {act.content}
                        </p>
                        {act.created_by && (
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            by {act.created_by}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <DocumentVault
            leadId={lead.id}
            initialDocuments={initialDocuments}
          />
        </div>
      </div>

      {/* Drawers & Modals */}
      <LeadCalculatorDrawer
        open={calcDrawerOpen}
        onClose={() => setCalcDrawerOpen(false)}
        leadName={lead.name}
        leadPhone={lead.phone}
        projectInterest={lead.project_interest}
        budgetMax={lead.budget_max}
        budgetMin={lead.budget_min}
      />

      <ScheduleVisitDialog
        open={visitDialogOpen}
        onOpenChange={setVisitDialogOpen}
        fixedLeadId={lead.id}
        fixedLeadName={lead.name}
        projects={projects}
        units={units}
        agents={agents}
      />

      <CreateDealDialog
        open={dealDialogOpen}
        onOpenChange={setDealDialogOpen}
        fixedLead={lead}
        units={units}
        agents={agents}
      />

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!open && !deletingLead) setDeleteDialogOpen(false);
        }}
      >
        <DialogContent
          onClose={() => {
            if (!deletingLead) setDeleteDialogOpen(false);
          }}
          className="max-w-md"
        >
          <DialogHeader>
            <DialogTitle>Delete {lead.name}?</DialogTitle>
            <DialogDescription>
              This permanently removes this lead and all {activities.length}{" "}
              activity log entries. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={deletingLead}
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deletingLead}
              onClick={handleDeleteLead}
            >
              {deletingLead && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete Lead
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
