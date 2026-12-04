"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
import { validateIndianPhone } from "@/lib/phone";
import { parseBudgetToINR } from "@/lib/format";
import {
  LEAD_SOURCES,
  type Agent,
  type LeadSource,
} from "@/types/database";

interface NewLeadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agents?: Agent[];
  onSuccess?: () => void;
}

export function NewLeadDialog({
  open,
  onOpenChange,
  agents = [],
  onSuccess,
}: NewLeadDialogProps) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [source, setSource] = React.useState<LeadSource>("Manual");
  const [projectInterest, setProjectInterest] = React.useState("");
  const [bhk, setBhk] = React.useState("2 BHK");
  const [locationPref, setLocationPref] = React.useState("");
  const [budgetMin, setBudgetMin] = React.useState("");
  const [budgetMax, setBudgetMax] = React.useState("");
  const [assignedTo, setAssignedTo] = React.useState("");
  const [nextFollowup, setNextFollowup] = React.useState("");
  const [notes, setNotes] = React.useState("");

  function resetForm() {
    setName("");
    setPhone("");
    setEmail("");
    setSource("Manual");
    setProjectInterest("");
    setBhk("2 BHK");
    setLocationPref("");
    setBudgetMin("");
    setBudgetMax("");
    setAssignedTo("");
    setNextFollowup("");
    setNotes("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Lead name is required.");
      return;
    }
    const phoneCheck = validateIndianPhone(phone);
    if (!phoneCheck.valid || !phoneCheck.normalized) {
      toast.error(phoneCheck.error || "Invalid Indian mobile number.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const minInr = parseBudgetToINR(budgetMin);
      const maxInr = parseBudgetToINR(budgetMax);

      const { data: inserted, error } = await supabase
        .from("leads")
        .insert({
          name: name.trim(),
          phone: phoneCheck.normalized,
          email: email.trim() || null,
          source,
          project_interest: projectInterest.trim() || null,
          bhk: bhk || null,
          location_pref: locationPref.trim() || null,
          budget_min: minInr,
          budget_max: maxInr,
          status: "new",
          assigned_to: assignedTo || null,
          next_followup_at: nextFollowup
            ? new Date(nextFollowup).toISOString()
            : null,
          notes: notes.trim() || null,
        })
        .select("id")
        .single();

      if (error) {
        if (error.code === "23505") {
          toast.error("A lead with this phone number already exists.");
        } else {
          toast.error(error.message);
        }
        return;
      }

      if (inserted) {
        await supabase.from("activities").insert({
          lead_id: inserted.id,
          type: "note",
          content: `Lead created manually (${source})`,
          created_by: user?.email || "CRM User",
        });
      }

      toast.success("Lead added successfully");
      resetForm();
      onOpenChange(false);
      onSuccess?.();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create lead");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add New Real Estate Lead</DialogTitle>
          <DialogDescription>
            Indian mobile numbers are automatically normalized to +91XXXXXXXXXX.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lead-name">Full Name *</Label>
              <Input
                id="lead-name"
                placeholder="e.g., Aarav Deshmukh"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-phone">Mobile Number *</Label>
              <Input
                id="lead-phone"
                placeholder="e.g., 98201 12233"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-email">Email</Label>
              <Input
                id="lead-email"
                type="email"
                placeholder="aarav@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-source">Source</Label>
              <Select
                id="lead-source"
                value={source}
                onChange={(e) => setSource(e.target.value as LeadSource)}
              >
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-project">Project Interest</Label>
              <Input
                id="lead-project"
                placeholder="e.g., Lodha World Towers"
                value={projectInterest}
                onChange={(e) => setProjectInterest(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-bhk">Configuration (BHK)</Label>
              <Select
                id="lead-bhk"
                value={bhk}
                onChange={(e) => setBhk(e.target.value)}
              >
                <option value="1 BHK">1 BHK</option>
                <option value="2 BHK">2 BHK</option>
                <option value="3 BHK">3 BHK</option>
                <option value="4 BHK">4 BHK</option>
                <option value="Penthouse">Penthouse</option>
                <option value="Commercial">Commercial</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-location">Preferred Location</Label>
              <Input
                id="lead-location"
                placeholder="e.g., Bandra West, Powai, Thane"
                value={locationPref}
                onChange={(e) => setLocationPref(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-agent">Assign Agent</Label>
              <Select
                id="lead-agent"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
              >
                <option value="">Unassigned</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.role})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-budget-min">Budget Min (e.g., 85L, 1.5 Cr)</Label>
              <Input
                id="lead-budget-min"
                placeholder="e.g., 95L"
                value={budgetMin}
                onChange={(e) => setBudgetMin(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-budget-max">Budget Max (e.g., 1.8 Cr)</Label>
              <Input
                id="lead-budget-max"
                placeholder="e.g., 1.4 Cr"
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="lead-followup">Next Follow-up</Label>
            <Input
              id="lead-followup"
              type="datetime-local"
              value={nextFollowup}
              onChange={(e) => setNextFollowup(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="lead-notes">Notes</Label>
            <Textarea
              id="lead-notes"
              placeholder="Client preferences, timeline, loan pre-approval..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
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
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Lead
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
