"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { recalculateAndSaveLeadScore } from "@/lib/lead-scoring";
import type { Agent, Lead, Project, Unit } from "@/types/database";

interface ScheduleVisitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leads?: Pick<Lead, "id" | "name" | "phone" | "project_interest">[];
  fixedLeadId?: string;
  fixedLeadName?: string;
  projects: Pick<Project, "id" | "name" | "location">[];
  units: Pick<Unit, "id" | "project_id" | "unit_no" | "bhk" | "status">[];
  agents: Agent[];
  onScheduled?: () => void;
}

export function ScheduleVisitDialog({
  open,
  onOpenChange,
  leads = [],
  fixedLeadId,
  fixedLeadName,
  projects,
  units,
  agents,
  onScheduled,
}: ScheduleVisitDialogProps) {
  const router = useRouter();
  const [leadId, setLeadId] = React.useState(fixedLeadId || leads[0]?.id || "");
  const [projectId, setProjectId] = React.useState(projects[0]?.id || "");
  const [unitId, setUnitId] = React.useState("");
  const [agentId, setAgentId] = React.useState(agents[0]?.id || "");
  const [scheduledAt, setScheduledAt] = React.useState(() => {
    const d = new Date(Date.now() + 24 * 3600_000);
    d.setMinutes(0, 0, 0);
    const offset = d.getTimezoneOffset();
    return new Date(d.getTime() - offset * 60_000).toISOString().slice(0, 16);
  });
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (fixedLeadId) setLeadId(fixedLeadId);
  }, [fixedLeadId]);

  const projectUnits = units.filter(
    (u) => (!projectId || u.project_id === projectId) && u.status !== "sold"
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const targetLeadId = fixedLeadId || leadId;
    if (!targetLeadId || !scheduledAt) {
      toast.error("Please select a lead and visit date/time.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const iso = new Date(scheduledAt).toISOString();
      const { error } = await supabase.from("site_visits").insert({
        lead_id: targetLeadId,
        project_id: projectId || null,
        unit_id: unitId || null,
        agent_id: agentId || null,
        scheduled_at: iso,
        status: "scheduled",
        notes: notes.trim() || null,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      const projName =
        projects.find((p) => p.id === projectId)?.name || "project";

      await supabase.from("activities").insert({
        lead_id: targetLeadId,
        type: "visit",
        content: `Site visit scheduled at ${projName} for ${format(
          new Date(iso),
          "dd MMM yyyy, hh:mm a"
        )}`,
        created_by: user?.email || "Site Visit Scheduler",
      });

      // Advance status to site_visit if lead is new/contacted
      await supabase
        .from("leads")
        .update({ status: "site_visit" })
        .eq("id", targetLeadId)
        .in("status", ["new", "contacted"]);

      await recalculateAndSaveLeadScore(supabase, targetLeadId);

      toast.success("Site visit scheduled");
      setNotes("");
      onOpenChange(false);
      onScheduled?.();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)}>
        <DialogHeader>
          <DialogTitle>Schedule Site Visit</DialogTitle>
          <DialogDescription>
            {fixedLeadName
              ? `Booking visit for ${fixedLeadName}`
              : "Assign an agent, project, and time slot."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          {!fixedLeadId && (
            <div className="space-y-1.5">
              <Label>Lead *</Label>
              <Select
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
                required
              >
                <option value="">Select lead...</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.phone})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setUnitId("");
                }}
              >
                <option value="">Any / Custom</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Unit (Optional)</Label>
              <Select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              >
                <option value="">Any available unit</option>
                {projectUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.unit_no} ({u.bhk})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Assigned Agent</Label>
              <Select
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Visit Date & Time *</Label>
              <Input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Visit Notes</Label>
            <Textarea
              rows={2}
              placeholder="Pickup details, sample flat preferences..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Schedule Visit
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
