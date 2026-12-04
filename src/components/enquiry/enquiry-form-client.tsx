"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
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
import { formatINRCompact } from "@/lib/format";
import type { Project, Unit } from "@/types/database";

const BUDGET_OPTIONS = [
  { label: "₹60 L – ₹1 Cr", value: "60L-1Cr" },
  { label: "₹1 Cr – ₹2 Cr", value: "1Cr-2Cr" },
  { label: "₹2 Cr – ₹3.5 Cr", value: "2Cr-3.5Cr" },
  { label: "₹3.5 Cr – ₹5.5 Cr", value: "3.5Cr-5.5Cr" },
  { label: "₹5.5 Cr – ₹9 Cr", value: "5.5Cr-9Cr" },
];

export function EnquiryFormClient({
  project,
  units,
}: {
  project: Project;
  units: Pick<Unit, "bhk" | "price" | "carpet_area" | "status">[];
}) {
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [bhk, setBhk] = React.useState("2 BHK");
  const [budgetRange, setBudgetRange] = React.useState("1Cr-2Cr");
  const [websiteUrl, setWebsiteUrl] = React.useState(""); // honeypot
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const availableUnits = units.filter((u) => u.status === "available");
  const minPrice =
    availableUnits.length > 0
      ? Math.min(...availableUnits.map((u) => u.price))
      : null;
  const bhks = Array.from(new Set(units.map((u) => u.bhk))).sort();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectSlug: project.slug,
          projectName: project.name,
          projectLocation: project.location,
          name,
          phone,
          bhk,
          budgetRange,
          website_url: websiteUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit enquiry");
        return;
      }
      setSubmitted(true);
      toast.success("Enquiry received! Our advisor will call you shortly.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/50 to-slate-100 px-4 py-8 dark:from-slate-950 dark:via-indigo-950/20 dark:to-slate-900">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold">PropFlow Realty</p>
              <p className="text-[11px] text-muted-foreground">
                Verified Project Showcase
              </p>
            </div>
          </div>
          {project.rera_number && (
            <Badge variant="secondary" className="gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              RERA: {project.rera_number}
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Project Highlights */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="gap-1">
                  <Sparkles className="h-3 w-3" />
                  Featured Project
                </Badge>
                {project.possession_date && (
                  <Badge variant="outline">
                    Possession: {project.possession_date}
                  </Badge>
                )}
              </div>
              <CardTitle className="mt-2 text-2xl sm:text-3xl">
                {project.name}
              </CardTitle>
              <CardDescription className="flex items-center gap-1.5 text-sm">
                <MapPin className="h-4 w-4 text-indigo-600" />
                {project.location}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {project.description ||
                  `Discover luxury residences at ${project.name} in ${project.location} with modern club amenities, thoughtful layouts, and seamless connectivity.`}
              </p>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground">Starting From</p>
                  <p className="mt-1 text-lg font-bold text-indigo-600 dark:text-indigo-400">
                    {minPrice ? formatINRCompact(minPrice) : "On Request"}
                  </p>
                </div>
                <div className="rounded-xl border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Configurations
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {bhks.length > 0 ? bhks.join(", ") : "2 & 3 BHK"}
                  </p>
                </div>
                <div className="rounded-xl border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Available Units
                  </p>
                  <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {availableUnits.length}
                  </p>
                </div>
              </div>

              {project.amenities && project.amenities.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Key Highlights
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {project.amenities.map((am) => (
                      <Badge key={am} variant="secondary">
                        {am}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Lead Capture Form */}
          <Card className="border-indigo-200 shadow-xl dark:border-indigo-900/60 lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg">
                Request Brochure & Floor Plan
              </CardTitle>
              <CardDescription>
                Get instant pricing, cost sheet & VIP site visit slot.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {submitted ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h3 className="text-base font-semibold">
                    Thank you, {name}!
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Our property advisor for {project.name} will reach out
                    within 15 minutes with floor plans and pricing.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      setSubmitted(false);
                      setName("");
                      setPhone("");
                    }}
                  >
                    Submit Another Enquiry
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {/* Honeypot field hidden from human users */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="website_url">Leave empty</label>
                    <input
                      id="website_url"
                      name="website_url"
                      tabIndex={-1}
                      autoComplete="off"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="enq-name">Full Name *</Label>
                    <Input
                      id="enq-name"
                      placeholder="e.g., Aarav Deshmukh"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="enq-phone">Indian Mobile Number *</Label>
                    <Input
                      id="enq-phone"
                      placeholder="e.g., 98201 12233"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="enq-bhk">Preferred Configuration</Label>
                    <Select
                      id="enq-bhk"
                      value={bhk}
                      onChange={(e) => setBhk(e.target.value)}
                    >
                      <option value="1 BHK">1 BHK</option>
                      <option value="2 BHK">2 BHK</option>
                      <option value="3 BHK">3 BHK</option>
                      <option value="4 BHK">4 BHK</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="enq-budget">Target Budget</Label>
                    <Select
                      id="enq-budget"
                      value={budgetRange}
                      onChange={(e) => setBudgetRange(e.target.value)}
                    >
                      {BUDGET_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={submitting}
                  >
                    {submitting && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Get Instant Callback & Cost Sheet
                  </Button>
                  <p className="text-center text-[11px] text-muted-foreground">
                    Protected against spam • Validated +91 mobile enquiry
                  </p>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
