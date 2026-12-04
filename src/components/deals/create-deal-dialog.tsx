"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addDays, format } from "date-fns";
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
import { Checkbox } from "@/components/ui/checkbox";
import { formatINRCompact } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type {
  Agent,
  Lead,
  MilestoneName,
  UnitWithRelations,
} from "@/types/database";

interface MilestoneDraft {
  name: MilestoneName;
  label: string;
  pct: number;
  dueDate: string;
  isReceived: boolean;
}

function buildDefaultMilestones(): MilestoneDraft[] {
  const today = new Date();
  return [
    {
      name: "token",
      label: "Token (5%)",
      pct: 5,
      dueDate: format(today, "yyyy-MM-dd"),
      isReceived: true,
    },
    {
      name: "booking",
      label: "Booking (15%)",
      pct: 15,
      dueDate: format(addDays(today, 15), "yyyy-MM-dd"),
      isReceived: false,
    },
    {
      name: "agreement",
      label: "Agreement (50%)",
      pct: 50,
      dueDate: format(addDays(today, 45), "yyyy-MM-dd"),
      isReceived: false,
    },
    {
      name: "registration",
      label: "Registration (30%)",
      pct: 30,
      dueDate: format(addDays(today, 90), "yyyy-MM-dd"),
      isReceived: false,
    },
  ];
}

export function CreateDealDialog({
  open,
  onOpenChange,
  fixedLead,
  leads = [],
  units = [],
  agents = [],
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fixedLead?: Pick<
    Lead,
    "id" | "name" | "project_interest" | "budget_max" | "budget_min" | "assigned_to"
  >;
  leads?: Pick<
    Lead,
    "id" | "name" | "project_interest" | "budget_max" | "budget_min" | "assigned_to"
  >[];
  units?: UnitWithRelations[];
  agents?: Agent[];
  onCreated?: () => void;
}) {
  const router = useRouter();
  const [leadId, setLeadId] = React.useState(fixedLead?.id || leads[0]?.id || "");
  const [unitId, setUnitId] = React.useState("");
  const [agentId, setAgentId] = React.useState(
    fixedLead?.assigned_to || agents[0]?.id || ""
  );
  const [projectName, setProjectName] = React.useState(
    fixedLead?.project_interest || ""
  );
  const [finalPrice, setFinalPrice] = React.useState(
    fixedLead?.budget_max || fixedLead?.budget_min || 15_000_000
  );
  const [commissionPct, setCommissionPct] = React.useState(2);
  const [milestones, setMilestones] = React.useState<MilestoneDraft[]>(
    buildDefaultMilestones
  );
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (fixedLead) {
      setLeadId(fixedLead.id);
      setProjectName(fixedLead.project_interest || "");
      setFinalPrice(fixedLead.budget_max || fixedLead.budget_min || 15_000_000);
      setAgentId(fixedLead.assigned_to || agents[0]?.id || "");
    }
  }, [fixedLead, agents]);

  const commissionAmount = Math.round((finalPrice * commissionPct) / 100);
  const availableUnits = units.filter((u) => u.status !== "sold");

  function handleUnitPick(pickedId: string) {
    setUnitId(pickedId);
    const u = availableUnits.find((item) => item.id === pickedId);
    if (u) {
      setFinalPrice(u.price);
      if (u.project?.name) setProjectName(u.project.name);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const targetLeadId = fixedLead?.id || leadId;
    if (!targetLeadId || !projectName.trim() || finalPrice <= 0) {
      toast.error("Please fill in lead, project, and final deal price.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data: deal, error: dealErr } = await supabase
        .from("deals")
        .insert({
          lead_id: targetLeadId,
          unit_id: unitId || null,
          agent_id: agentId || null,
          project_name: projectName.trim(),
          final_price: finalPrice,
          commission_pct: commissionPct,
          commission_amount: commissionAmount,
          closed_at: new Date().toISOString().slice(0, 10),
        })
        .select("id")
        .single();

      if (dealErr || !deal) {
        toast.error(dealErr?.message || "Failed to create deal");
        return;
      }

      const milestoneRows = milestones.map((m) => ({
        deal_id: deal.id,
        name: m.name,
        amount: Math.round((finalPrice * m.pct) / 100),
        due_date: m.dueDate,
        is_received: m.isReceived,
        received_at: m.isReceived ? new Date().toISOString() : null,
      }));

      await supabase.from("deal_milestones").insert(milestoneRows);

      if (unitId) {
        await supabase
          .from("units")
          .update({ status: "sold" })
          .eq("id", unitId);
      }

      await supabase
        .from("leads")
        .update({ status: "won" })
        .eq("id", targetLeadId);

      await supabase.from("activities").insert({
        lead_id: targetLeadId,
        type: "note",
        content: `Deal closed at ${projectName.trim()} for ${formatINRCompact(
          finalPrice
        )} (${commissionPct}% commission = ${formatINRCompact(
          commissionAmount
        )})`,
        created_by: user?.email || "Deals Desk",
      });

      toast.success("Deal & payment milestones created!");
      onOpenChange(false);
      onCreated?.();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Create Deal & Commission Milestones</DialogTitle>
          <DialogDescription>
            Record final sale value, brokerage %, and payment milestones.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {!fixedLead && (
              <div className="space-y-1.5">
                <Label>Buyer Lead *</Label>
                <Select
                  value={leadId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setLeadId(id);
                    const found = leads.find((l) => l.id === id);
                    if (found) {
                      if (found.project_interest)
                        setProjectName(found.project_interest);
                      if (found.budget_max || found.budget_min)
                        setFinalPrice(
                          found.budget_max || found.budget_min || finalPrice
                        );
                      if (found.assigned_to) setAgentId(found.assigned_to);
                    }
                  }}
                >
                  <option value="">Select lead...</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Inventory Unit (Optional)</Label>
              <Select
                value={unitId}
                onChange={(e) => handleUnitPick(e.target.value)}
              >
                <option value="">Custom / Off-sheet unit</option>
                {availableUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.project?.name} • {u.unit_no} ({u.bhk},{" "}
                    {formatINRCompact(u.price)})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Project Name *</Label>
              <Input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Closing Agent</Label>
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
              <Label>Final Deal Price (₹) *</Label>
              <Input
                type="number"
                value={finalPrice}
                onChange={(e) => setFinalPrice(Number(e.target.value) || 0)}
                required
              />
              <p className="text-xs text-muted-foreground">
                {formatINRCompact(finalPrice)}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Commission (%)</Label>
              <Input
                type="number"
                step="0.1"
                value={commissionPct}
                onChange={(e) =>
                  setCommissionPct(Number(e.target.value) || 0)
                }
              />
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Brokerage: {formatINRCompact(commissionAmount)}
              </p>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Payment Milestones
            </p>
            <div className="space-y-2">
              {milestones.map((m, idx) => (
                <div
                  key={m.name}
                  className="grid grid-cols-2 items-center gap-2 rounded-lg border bg-card/60 p-2 text-xs sm:grid-cols-12 sm:border-0 sm:bg-transparent sm:p-0"
                >
                  <div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-4 sm:justify-start">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={m.isReceived}
                        onCheckedChange={(checked) =>
                          setMilestones((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, isReceived: checked } : item
                            )
                          )
                        }
                        ariaLabel={`Mark ${m.label} received`}
                      />
                      <span className="font-medium capitalize">{m.name}</span>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground sm:hidden">
                      {formatINRCompact(Math.round((finalPrice * m.pct) / 100))}
                    </span>
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    <Input
                      type="number"
                      className="h-7 text-xs"
                      value={m.pct}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, pct: Number(e.target.value) || 0 }
                              : item
                          )
                        )
                      }
                    />
                  </div>
                  <div className="hidden text-right font-mono text-[11px] text-muted-foreground sm:col-span-2 sm:block">
                    {formatINRCompact(Math.round((finalPrice * m.pct) / 100))}
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    <Input
                      type="date"
                      className="h-7 text-[11px]"
                      value={m.dueDate}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, dueDate: e.target.value }
                              : item
                          )
                        )
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Deal
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
