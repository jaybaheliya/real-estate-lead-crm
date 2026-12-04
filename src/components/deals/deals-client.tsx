"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  BadgeIndianRupee,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { CreateDealDialog } from "@/components/deals/create-deal-dialog";
import { formatINRCompact } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type {
  Agent,
  DealMilestone,
  DealWithDetails,
  Lead,
  UnitWithRelations,
} from "@/types/database";

export function DealsClient({
  initialDeals,
  leads,
  units,
  agents,
}: {
  initialDeals: DealWithDetails[];
  leads: Pick<
    Lead,
    "id" | "name" | "project_interest" | "budget_max" | "budget_min" | "assigned_to"
  >[];
  units: UnitWithRelations[];
  agents: Agent[];
}) {
  const router = useRouter();
  const [deals, setDeals] = React.useState(initialDeals);
  const [createOpen, setCreateOpen] = React.useState(false);

  React.useEffect(() => {
    setDeals(initialDeals);
  }, [initialDeals]);

  const totals = React.useMemo(() => {
    let totalVolume = 0;
    let totalCommission = 0;
    let receivedMilestones = 0;
    let pendingMilestones = 0;
    let commissionReceived = 0;
    let commissionPending = 0;

    for (const deal of deals) {
      totalVolume += Number(deal.final_price || 0);
      totalCommission += Number(deal.commission_amount || 0);

      const ms = deal.milestones || [];
      const dealRec = ms
        .filter((m) => m.is_received)
        .reduce((s, m) => s + Number(m.amount || 0), 0);
      const dealPend = ms
        .filter((m) => !m.is_received)
        .reduce((s, m) => s + Number(m.amount || 0), 0);

      receivedMilestones += dealRec;
      pendingMilestones += dealPend;

      const totalMs = dealRec + dealPend;
      const ratio = totalMs > 0 ? dealRec / totalMs : 0;
      const earned = Math.round(Number(deal.commission_amount || 0) * ratio);
      commissionReceived += earned;
      commissionPending += Math.max(
        0,
        Number(deal.commission_amount || 0) - earned
      );
    }

    return {
      totalVolume,
      totalCommission,
      receivedMilestones,
      pendingMilestones,
      commissionReceived,
      commissionPending,
    };
  }, [deals]);

  async function toggleMilestone(dealId: string, milestone: DealMilestone) {
    const nextReceived = !milestone.is_received;
    const receivedAt = nextReceived ? new Date().toISOString() : null;

    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== dealId) return d;
        return {
          ...d,
          milestones: (d.milestones || []).map((m) =>
            m.id === milestone.id
              ? { ...m, is_received: nextReceived, received_at: receivedAt }
              : m
          ),
        };
      })
    );

    const supabase = createClient();
    const { error } = await supabase
      .from("deal_milestones")
      .update({ is_received: nextReceived, received_at: receivedAt })
      .eq("id", milestone.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(
      `${milestone.name.toUpperCase()} marked ${
        nextReceived ? "Received" : "Pending"
      }`
    );
    router.refresh();
  }

  async function handleDeleteDeal(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("deals").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDeals((prev) => prev.filter((d) => d.id !== id));
    toast.success("Deal deleted");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Deals & Commissions
          </h1>
          <p className="text-sm text-muted-foreground">
            Track closed property sales, brokerage payouts, and payment
            milestones.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Deal
        </Button>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">
            Total Sales ({deals.length} deals)
          </p>
          <p className="mt-1 text-2xl font-bold">
            {formatINRCompact(totals.totalVolume)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total Commission</p>
          <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
            {formatINRCompact(totals.totalCommission)}
          </p>
        </Card>
        <Card className="border-emerald-200/80 p-4 dark:border-emerald-900/60">
          <p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Received (Payments / Comm.)
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatINRCompact(totals.receivedMilestones)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Comm. earned: {formatINRCompact(totals.commissionReceived)}
          </p>
        </Card>
        <Card className="border-amber-200/80 p-4 dark:border-amber-900/60">
          <p className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
            <Clock className="h-3.5 w-3.5" />
            Pending (Payments / Comm.)
          </p>
          <p className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
            {formatINRCompact(totals.pendingMilestones)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Comm. pending: {formatINRCompact(totals.commissionPending)}
          </p>
        </Card>
      </div>

      {/* Deals List */}
      {deals.length === 0 ? (
        <EmptyState
          icon={BadgeIndianRupee}
          title="No deals recorded yet"
          description="Mark a lead as Won or click New Deal to start tracking commission and milestones."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create First Deal
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {deals.map((deal) => {
            const ms = deal.milestones || [];
            const recCount = ms.filter((m) => m.is_received).length;
            return (
              <Card key={deal.id}>
                <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">
                        <Link
                          href={`/leads/${deal.lead_id}`}
                          className="hover:text-indigo-600"
                        >
                          {deal.lead?.name || "Buyer"}
                        </Link>{" "}
                        — {deal.project_name}
                      </CardTitle>
                      {deal.unit && (
                        <Badge variant="secondary">
                          Unit {deal.unit.unit_no} ({deal.unit.bhk})
                        </Badge>
                      )}
                      <Badge variant="success">
                        {recCount}/{ms.length} Milestones Paid
                      </Badge>
                    </div>
                    <CardDescription>
                      Closed {format(new Date(deal.closed_at), "dd MMM yyyy")} •
                      Agent: {deal.agent?.name || "Unassigned"}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-bold">
                        {formatINRCompact(deal.final_price)}
                      </p>
                      <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        Comm ({deal.commission_pct}%):{" "}
                        {formatINRCompact(deal.commission_amount)}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteDeal(deal.id)}
                      aria-label="Delete deal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {ms.map((m) => (
                      <div
                        key={m.id}
                        className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition-colors ${
                          m.is_received
                            ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30"
                            : "bg-muted/20"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <Checkbox
                            checked={m.is_received}
                            onCheckedChange={() => toggleMilestone(deal.id, m)}
                            ariaLabel={`Toggle ${m.name}`}
                            className="mt-0.5"
                          />
                          <div>
                            <p className="text-xs font-semibold capitalize">
                              {m.name}
                            </p>
                            <p className="text-sm font-bold">
                              {formatINRCompact(m.amount)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Due {format(new Date(m.due_date), "dd MMM yyyy")}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={m.is_received ? "success" : "outline"}
                          className="text-[10px]"
                        >
                          {m.is_received ? "Received" : "Pending"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <CreateDealDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        leads={leads}
        units={units}
        agents={agents}
      />
    </div>
  );
}
