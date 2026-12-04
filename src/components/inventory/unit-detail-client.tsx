"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  Compass,
  IndianRupee,
  Loader2,
  MessageCircle,
  Ruler,
  Save,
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { LeadScoreBadge, StatusBadge } from "@/components/ui/status-badge";
import { formatBudgetRange, formatINRCompact } from "@/lib/format";
import { toWhatsAppDigits } from "@/lib/phone";
import { createClient } from "@/lib/supabase/client";
import type {
  LeadWithAgent,
  UnitStatus,
  UnitWithRelations,
} from "@/types/database";

export function UnitDetailClient({
  initialUnit,
  matchingLeads,
}: {
  initialUnit: UnitWithRelations;
  matchingLeads: LeadWithAgent[];
}) {
  const router = useRouter();
  const [unit, setUnit] = React.useState(initialUnit);
  const [price, setPrice] = React.useState(initialUnit.price);
  const [notes, setNotes] = React.useState(initialUnit.notes || "");
  const [saving, setSaving] = React.useState(false);

  async function updateStatus(nextStatus: UnitStatus) {
    setUnit((prev) => ({ ...prev, status: nextStatus }));
    const supabase = createClient();
    const { error } = await supabase
      .from("units")
      .update({ status: nextStatus })
      .eq("id", unit.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Unit ${unit.unit_no} marked ${nextStatus.toUpperCase()}`);
    router.refresh();
  }

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("units")
        .update({ price, notes: notes.trim() || null })
        .eq("id", unit.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setUnit((prev) => ({ ...prev, price, notes: notes.trim() || null }));
      toast.success("Unit details updated");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/inventory"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Inventory
        </Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {unit.project?.name} • Unit {unit.unit_no}
            </h1>
            <p className="text-sm text-muted-foreground">
              {unit.tower?.name} • Floor {unit.floor} • {unit.project?.location}
            </p>
          </div>
          <div className="flex gap-2">
            {(["available", "hold", "sold"] as UnitStatus[]).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={unit.status === st ? "default" : "outline"}
                onClick={() => updateStatus(st)}
                className="capitalize"
              >
                {st}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Unit Specifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Building2 className="h-4 w-4" /> Configuration
              </span>
              <span className="font-semibold">{unit.bhk}</span>
            </div>
            <div className="flex justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Ruler className="h-4 w-4" /> Carpet Area
              </span>
              <span className="font-medium">{unit.carpet_area} sq.ft</span>
            </div>
            {unit.super_builtup_area && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Super Built-up</span>
                <span className="font-medium">
                  {unit.super_builtup_area} sq.ft
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Compass className="h-4 w-4" /> Facing
              </span>
              <span className="font-medium">{unit.facing}</span>
            </div>
            <div className="flex justify-between border-t pt-2">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <IndianRupee className="h-4 w-4" /> Price
              </span>
              <span className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                {formatINRCompact(unit.price)}
              </span>
            </div>

            <form
              onSubmit={handleSaveDetails}
              className="space-y-3 border-t pt-3"
            >
              <div className="space-y-1.5">
                <Label>Update Price (₹)</Label>
                <Input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Unit Notes</Label>
                <Textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm" className="w-full" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Unit
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Matching Interested Leads ({matchingLeads.length})
            </CardTitle>
            <CardDescription>
              Active buyers whose BHK or budget matches this unit
            </CardDescription>
          </CardHeader>
          <CardContent>
            {matchingLeads.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No active leads match this unit&apos;s BHK/budget yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {matchingLeads.map((lead) => {
                  const msg = encodeURIComponent(
                    `Hi ${lead.name}, we have an available ${unit.bhk} unit (${unit.unit_no}, Floor ${unit.floor}, ${unit.carpet_area} sq.ft, ${unit.facing}) at ${unit.project?.name} priced at ${formatINRCompact(
                      unit.price
                    )}. Would you like the floor plan or a site visit?`
                  );
                  return (
                    <div
                      key={lead.id}
                      className="flex flex-col gap-2 rounded-xl border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/leads/${lead.id}`}
                            className="font-semibold hover:text-indigo-600"
                          >
                            {lead.name}
                          </Link>
                          <StatusBadge status={lead.status} />
                          <LeadScoreBadge
                            score={lead.score}
                            tier={lead.score_tier}
                          />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {lead.bhk || "Any BHK"} • Budget:{" "}
                          {formatBudgetRange(lead.budget_min, lead.budget_max)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={`https://wa.me/${toWhatsAppDigits(
                            lead.phone
                          )}?text=${msg}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Share Unit
                        </a>
                        <Link href={`/leads/${lead.id}`}>
                          <Badge variant="outline" className="cursor-pointer py-1">
                            Open Lead
                          </Badge>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
