"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Calculator,
  Download,
  FileText,
  Home,
  Landmark,
  MessageCircle,
  Percent,
  Ruler,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  calculateCostSheet,
  calculateEMI,
  calculateLoanEligibility,
  calculatePrepayment,
  calculateRentVsBuy,
  calculateStampDutyGst,
  convertArea,
} from "@/lib/calculators";
import { exportCostSheetPdf } from "@/lib/pdf-cost-sheet";
import { cn, formatINRCompact } from "@/lib/format";
import { toWhatsAppDigits } from "@/lib/phone";

type CalcTab =
  | "emi"
  | "cost_sheet"
  | "eligibility"
  | "stamp_duty"
  | "area"
  | "rent_vs_buy"
  | "prepayment";

const ALL_TABS: { id: CalcTab; label: string; icon: React.ElementType }[] = [
  { id: "emi", label: "EMI", icon: Calculator },
  { id: "cost_sheet", label: "Cost Sheet & PDF", icon: FileText },
  { id: "eligibility", label: "Loan Eligibility", icon: Landmark },
  { id: "stamp_duty", label: "Stamp Duty & GST", icon: Percent },
  { id: "area", label: "Area Converter", icon: Ruler },
  { id: "rent_vs_buy", label: "Rent vs Buy & ROI", icon: Home },
  { id: "prepayment", label: "Prepayment", icon: TrendingUp },
];

const CHART_TOOLTIP_STYLE = {
  borderRadius: "10px",
  border: "1px solid hsl(var(--border))",
  backgroundColor: "hsl(var(--card))",
  color: "hsl(var(--foreground))",
  fontSize: "12px",
};

function fmtFullINR(n: number) {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export interface CalculatorsClientProps {
  embedded?: boolean;
  prefillBudget?: number | null;
  prefillProject?: string | null;
  prefillLeadName?: string | null;
  prefillLeadPhone?: string | null;
}

export function CalculatorsClient({
  embedded = false,
  prefillBudget,
  prefillProject,
  prefillLeadName,
  prefillLeadPhone,
}: CalculatorsClientProps) {
  const tabs = embedded
    ? ALL_TABS.filter((t) => t.id === "emi" || t.id === "cost_sheet")
    : ALL_TABS;

  const [activeTab, setActiveTab] = React.useState<CalcTab>(
    embedded ? "emi" : "emi"
  );

  // 1. EMI State
  const defaultLoan =
    prefillBudget && prefillBudget > 0
      ? Math.round(prefillBudget * 0.8)
      : 10_000_000;
  const [emiPrincipal, setEmiPrincipal] = React.useState(defaultLoan);
  const [emiRate, setEmiRate] = React.useState(8.5);
  const [emiTenure, setEmiTenure] = React.useState(20);
  const emiResult = React.useMemo(
    () => calculateEMI(emiPrincipal, emiRate, emiTenure),
    [emiPrincipal, emiRate, emiTenure]
  );

  // 2. Loan Eligibility State
  const [monthlyIncome, setMonthlyIncome] = React.useState(300000);
  const [existingEmis, setExistingEmis] = React.useState(25000);
  const [eligRate, setEligRate] = React.useState(8.5);
  const [eligTenure, setEligTenure] = React.useState(20);
  const [foirPct, setFoirPct] = React.useState(50);
  const eligResult = React.useMemo(
    () =>
      calculateLoanEligibility({
        monthlyIncome,
        existingEmis,
        annualRatePct: eligRate,
        tenureYears: eligTenure,
        foirPct,
      }),
    [monthlyIncome, existingEmis, eligRate, eligTenure, foirPct]
  );

  // 3. Stamp Duty & GST State (Maharashtra defaults)
  const [sdValue, setSdValue] = React.useState(prefillBudget || 15_000_000);
  const [sdPct, setSdPct] = React.useState(6);
  const [regPct, setRegPct] = React.useState(1);
  const [regCap, setRegCap] = React.useState(30000);
  const [gstPct, setGstPct] = React.useState(5);
  const sdResult = React.useMemo(
    () =>
      calculateStampDutyGst({
        agreementValue: sdValue,
        stampDutyPct: sdPct,
        registrationPct: regPct,
        registrationCap: regCap,
        gstPct,
      }),
    [sdValue, sdPct, regPct, regCap, gstPct]
  );

  // 4. Cost Sheet State
  const [csProject, setCsProject] = React.useState(
    prefillProject || "Lodha Park Residences"
  );
  const [csLeadName, setCsLeadName] = React.useState(
    prefillLeadName || "Valued Homebuyer"
  );
  const [csUnitLabel, setCsUnitLabel] = React.useState("A-1402");
  const [csArea, setCsArea] = React.useState(950);
  const [csRate, setCsRate] = React.useState(
    prefillBudget && prefillBudget > 0
      ? Math.round((prefillBudget * 0.85) / 950)
      : 22000
  );
  const [csFloor, setCsFloor] = React.useState(14);
  const [csFloorRise, setCsFloorRise] = React.useState(100);
  const [csParkings, setCsParkings] = React.useState(1);
  const [csParkingRate, setCsParkingRate] = React.useState(600000);
  const [csPlc, setCsPlc] = React.useState(350000);
  const [csGst, setCsGst] = React.useState(5);
  const [csStampDuty, setCsStampDuty] = React.useState(6);
  const csResult = React.useMemo(
    () =>
      calculateCostSheet({
        carpetArea: csArea,
        ratePerSqft: csRate,
        floorNo: csFloor,
        floorRisePerSqft: csFloorRise,
        parkingCount: csParkings,
        parkingRate: csParkingRate,
        plcAmount: csPlc,
        gstPct: csGst,
        stampDutyPct: csStampDuty,
      }),
    [
      csArea,
      csRate,
      csFloor,
      csFloorRise,
      csParkings,
      csParkingRate,
      csPlc,
      csGst,
      csStampDuty,
    ]
  );

  // 5. Area Converter State
  const [areaVal, setAreaVal] = React.useState(1000);
  const [areaBasis, setAreaBasis] = React.useState<
    "carpet" | "builtup" | "super_builtup"
  >("carpet");
  const [areaUnit, setAreaUnit] = React.useState<"sqft" | "sqm">("sqft");
  const [loadingPct, setLoadingPct] = React.useState(30);
  const areaResult = React.useMemo(
    () =>
      convertArea({
        value: areaVal,
        basis: areaBasis,
        unit: areaUnit,
        loadingPct,
      }),
    [areaVal, areaBasis, areaUnit, loadingPct]
  );

  // 6. Rent vs Buy State
  const [rvbPrice, setRvbPrice] = React.useState(prefillBudget || 18_000_000);
  const [rvbDownPct, setRvbDownPct] = React.useState(20);
  const [rvbRate, setRvbRate] = React.useState(8.5);
  const [rvbTenure, setRvbTenure] = React.useState(20);
  const [rvbRent, setRvbRent] = React.useState(55000);
  const [rvbRentEsc, setRvbRentEsc] = React.useState(7);
  const [rvbApprec, setRvbApprec] = React.useState(8);
  const rvbResult = React.useMemo(
    () =>
      calculateRentVsBuy({
        propertyPrice: rvbPrice,
        downPaymentPct: rvbDownPct,
        loanRatePct: rvbRate,
        tenureYears: rvbTenure,
        monthlyRent: rvbRent,
        rentEscalationPct: rvbRentEsc,
        appreciationPct: rvbApprec,
      }),
    [
      rvbPrice,
      rvbDownPct,
      rvbRate,
      rvbTenure,
      rvbRent,
      rvbRentEsc,
      rvbApprec,
    ]
  );

  // 7. Prepayment State
  const [prepPrincipal, setPrepPrincipal] = React.useState(defaultLoan);
  const [prepRate, setPrepRate] = React.useState(8.5);
  const [prepTenure, setPrepTenure] = React.useState(20);
  const [prepExtraMonthly, setPrepExtraMonthly] = React.useState(15000);
  const [prepLumpSum, setPrepLumpSum] = React.useState(500000);
  const prepResult = React.useMemo(
    () =>
      calculatePrepayment({
        principal: prepPrincipal,
        annualRatePct: prepRate,
        tenureYears: prepTenure,
        extraMonthly: prepExtraMonthly,
        lumpSum: prepLumpSum,
      }),
    [prepPrincipal, prepRate, prepTenure, prepExtraMonthly, prepLumpSum]
  );

  function shareOnWhatsApp(summaryText: string) {
    const phoneDigits = prefillLeadPhone
      ? toWhatsAppDigits(prefillLeadPhone)
      : "";
    const base = phoneDigits
      ? `https://wa.me/${phoneDigits}?text=`
      : `https://wa.me/?text=`;
    window.open(base + encodeURIComponent(summaryText), "_blank", "noreferrer");
  }

  return (
    <div className="space-y-5">
      {!embedded && (
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Real Estate Financial Calculators
          </h1>
          <p className="text-sm text-muted-foreground">
            Interactive EMI, Eligibility, Maharashtra Stamp Duty, Branded PDF
            Cost Sheet, Area, Rent vs Buy ROI & Prepayment tools.
          </p>
        </div>
      )}

      {/* Tab Selector */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={active ? "default" : "outline"}
              onClick={() => setActiveTab(tab.id)}
              className={cn("gap-1.5", active && "shadow-sm")}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </Button>
          );
        })}
      </div>

      {/* 1. EMI CALCULATOR */}
      {activeTab === "emi" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Loan Parameters</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Loan Amount (INR)</Label>
                <Input
                  type="number"
                  value={emiPrincipal}
                  onChange={(e) => setEmiPrincipal(Number(e.target.value) || 0)}
                />
                <p className="text-xs text-muted-foreground">
                  {formatINRCompact(emiPrincipal)}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>Interest Rate (% p.a.)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={emiRate}
                  onChange={(e) => setEmiRate(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tenure (Years)</Label>
                <Input
                  type="number"
                  min={1}
                  max={35}
                  value={emiTenure}
                  onChange={(e) =>
                    setEmiTenure(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </div>
              <Button
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() =>
                  shareOnWhatsApp(
                    `Home Loan EMI Estimate:\n• Loan Amount: ${fmtFullINR(
                      emiPrincipal
                    )} (${formatINRCompact(
                      emiPrincipal
                    )})\n• Interest Rate: ${emiRate}% p.a.\n• Tenure: ${emiTenure} Years\n• Monthly EMI: ${fmtFullINR(
                      emiResult.monthlyEmi
                    )}\n• Total Interest: ${fmtFullINR(
                      emiResult.totalInterest
                    )}\n• Total Payable: ${fmtFullINR(emiResult.totalPayment)}`
                  )
                }
              >
                <MessageCircle className="h-4 w-4" />
                Share on WhatsApp
              </Button>
            </CardContent>
          </Card>

          <div className="min-w-0 space-y-5 lg:col-span-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Monthly EMI</p>
                <p className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {fmtFullINR(emiResult.monthlyEmi)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Total Interest</p>
                <p className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
                  {formatINRCompact(emiResult.totalInterest)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Total Payment</p>
                <p className="mt-1 text-xl font-bold">
                  {formatINRCompact(emiResult.totalPayment)}
                </p>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Principal vs Interest Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Principal", value: emiPrincipal },
                        { name: "Interest", value: emiResult.totalInterest },
                      ]}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                    >
                      <Cell fill="#6366f1" />
                      <Cell fill="#f59e0b" />
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => fmtFullINR(v)}
                      contentStyle={CHART_TOOLTIP_STYLE}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {!embedded && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Yearly Amortization Schedule
                  </CardTitle>
                </CardHeader>
                <CardContent className="max-h-64 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Year</TableHead>
                        <TableHead className="text-right">Principal</TableHead>
                        <TableHead className="text-right">Interest</TableHead>
                        <TableHead className="text-right">
                          Closing Balance
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {emiResult.yearlySchedule.map((row) => (
                        <TableRow key={row.year}>
                          <TableCell className="font-medium">
                            Year {row.year}
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            {fmtFullINR(row.principalPaid)}
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            {fmtFullINR(row.interestPaid)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            {fmtFullINR(row.closingBalance)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* 2. COST SHEET GENERATOR + PDF */}
      {activeTab === "cost_sheet" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">
                Unit Cost Sheet Inputs
              </CardTitle>
              <CardDescription>
                Customize area, rate/sqft, floor rise, parking, PLC & taxes.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Project Name</Label>
                <Input
                  value={csProject}
                  onChange={(e) => setCsProject(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Lead / Buyer Name</Label>
                <Input
                  value={csLeadName}
                  onChange={(e) => setCsLeadName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Unit Number</Label>
                <Input
                  value={csUnitLabel}
                  onChange={(e) => setCsUnitLabel(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Carpet Area (sq.ft)</Label>
                <Input
                  type="number"
                  value={csArea}
                  onChange={(e) => setCsArea(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Base Rate (₹ / sq.ft)</Label>
                <Input
                  type="number"
                  value={csRate}
                  onChange={(e) => setCsRate(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Floor Number</Label>
                <Input
                  type="number"
                  min={1}
                  value={csFloor}
                  onChange={(e) => setCsFloor(Number(e.target.value) || 1)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Floor Rise (₹ / sq.ft / floor)</Label>
                <Input
                  type="number"
                  value={csFloorRise}
                  onChange={(e) => setCsFloorRise(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Parking Slots & Rate (₹)</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    min={0}
                    value={csParkings}
                    onChange={(e) => setCsParkings(Number(e.target.value) || 0)}
                  />
                  <Input
                    type="number"
                    value={csParkingRate}
                    onChange={(e) =>
                      setCsParkingRate(Number(e.target.value) || 0)
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>PLC Charges (₹)</Label>
                <Input
                  type="number"
                  value={csPlc}
                  onChange={(e) => setCsPlc(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>GST % & Stamp Duty %</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    step="0.5"
                    value={csGst}
                    onChange={(e) => setCsGst(Number(e.target.value) || 0)}
                  />
                  <Input
                    type="number"
                    step="0.5"
                    value={csStampDuty}
                    onChange={(e) =>
                      setCsStampDuty(Number(e.target.value) || 0)
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quotation Summary</CardTitle>
              <CardDescription>
                {csProject} • {csUnitLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Base Price</span>
                <span className="font-medium">
                  {fmtFullINR(csResult.basePrice)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Floor Rise</span>
                <span className="font-medium">
                  {fmtFullINR(csResult.floorRiseTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Parking</span>
                <span className="font-medium">
                  {fmtFullINR(csResult.parkingTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">PLC</span>
                <span className="font-medium">
                  {fmtFullINR(csResult.plcAmount)}
                </span>
              </div>
              <div className="flex justify-between border-t pt-2 font-semibold">
                <span>Agreement Value</span>
                <span>{fmtFullINR(csResult.agreementValue)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>GST ({csGst}%)</span>
                <span>{fmtFullINR(csResult.gst)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Stamp Duty ({csStampDuty}%)</span>
                <span>{fmtFullINR(csResult.stampDuty)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Registration</span>
                <span>{fmtFullINR(csResult.registrationFee)}</span>
              </div>
              <div className="mt-2 rounded-xl bg-indigo-50 p-3 dark:bg-indigo-950/60">
                <p className="text-xs text-muted-foreground">
                  All-In Final Price
                </p>
                <p className="text-xl font-bold text-indigo-700 dark:text-indigo-300">
                  {fmtFullINR(csResult.finalPrice)}
                </p>
                <p className="text-xs text-muted-foreground">
                  ({formatINRCompact(csResult.finalPrice)})
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <Button
                  className="w-full"
                  onClick={() => {
                    exportCostSheetPdf({
                      projectName: csProject,
                      leadName: csLeadName,
                      unitLabel: csUnitLabel,
                      carpetArea: csArea,
                      ratePerSqft: csRate,
                      floorNo: csFloor,
                      parkingCount: csParkings,
                      gstPct: csGst,
                      stampDutyPct: csStampDuty,
                      result: csResult,
                    });
                    toast.success("Downloaded branded PDF quotation");
                  }}
                >
                  <Download className="h-4 w-4" />
                  Export Branded PDF
                </Button>
                <Button
                  className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                  onClick={() =>
                    shareOnWhatsApp(
                      `Cost Sheet Quotation — ${csProject} (${csUnitLabel})\nFor: ${csLeadName}\n• Carpet Area: ${csArea} sq.ft @ ${fmtFullINR(
                        csRate
                      )}/sq.ft\n• Agreement Value: ${fmtFullINR(
                        csResult.agreementValue
                      )}\n• GST (${csGst}%): ${fmtFullINR(
                        csResult.gst
                      )}\n• Stamp Duty + Reg: ${fmtFullINR(
                        csResult.stampDuty + csResult.registrationFee
                      )}\n*Final All-In Price: ${fmtFullINR(
                        csResult.finalPrice
                      )} (${formatINRCompact(csResult.finalPrice)})*`
                    )
                  }
                >
                  <MessageCircle className="h-4 w-4" />
                  Share on WhatsApp
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 3. LOAN ELIGIBILITY */}
      {!embedded && activeTab === "eligibility" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Applicant Financials</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="space-y-1.5">
                <Label>Net Monthly Income (₹)</Label>
                <Input
                  type="number"
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Existing Monthly EMIs (₹)</Label>
                <Input
                  type="number"
                  value={existingEmis}
                  onChange={(e) => setExistingEmis(Number(e.target.value) || 0)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Rate (%)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={eligRate}
                    onChange={(e) => setEligRate(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tenure (Yrs)</Label>
                  <Input
                    type="number"
                    value={eligTenure}
                    onChange={(e) =>
                      setEligTenure(Math.max(1, Number(e.target.value) || 1))
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Bank FOIR Limit (%)</Label>
                <Input
                  type="number"
                  value={foirPct}
                  onChange={(e) => setFoirPct(Number(e.target.value) || 50)}
                />
              </div>
              <Button
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() =>
                  shareOnWhatsApp(
                    `Home Loan Eligibility Estimate:\n• Max Affordable EMI: ${fmtFullINR(
                      eligResult.maxEmi
                    )}/mo\n• Max Loan Eligible: ${formatINRCompact(
                      eligResult.maxLoanAmount
                    )}\n• Recommended Property Budget (80% LTV): ${formatINRCompact(
                      eligResult.maxPropertyPrice
                    )}`
                  )
                }
              >
                <MessageCircle className="h-4 w-4" />
                Share on WhatsApp
              </Button>
            </CardContent>
          </Card>

          <div className="min-w-0 space-y-4 lg:col-span-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Max Monthly EMI</p>
                <p className="mt-1 text-xl font-bold">
                  {fmtFullINR(eligResult.maxEmi)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Max Loan Amount</p>
                <p className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {formatINRCompact(eligResult.maxLoanAmount)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">
                  Max Property Price (80% LTV)
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {formatINRCompact(eligResult.maxPropertyPrice)}
                </p>
              </Card>
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Loan vs Property Budget
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      {
                        name: "Max Loan",
                        amount: eligResult.maxLoanAmount,
                      },
                      {
                        name: "Down Payment (20%)",
                        amount:
                          eligResult.maxPropertyPrice - eligResult.maxLoanAmount,
                      },
                      {
                        name: "Max Property Price",
                        amount: eligResult.maxPropertyPrice,
                      },
                    ]}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis
                      tickFormatter={(v: number) =>
                        `₹${(v / 100000).toFixed(0)}L`
                      }
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(v: number) => fmtFullINR(v)}
                      contentStyle={CHART_TOOLTIP_STYLE}
                    />
                    <Bar dataKey="amount" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* 4. STAMP DUTY & GST */}
      {!embedded && activeTab === "stamp_duty" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Maharashtra Tax Settings
              </CardTitle>
              <CardDescription>
                Pre-filled with Maharashtra defaults (editable).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>Agreement Value (₹)</Label>
                <Input
                  type="number"
                  value={sdValue}
                  onChange={(e) => setSdValue(Number(e.target.value) || 0)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Stamp Duty (%)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={sdPct}
                    onChange={(e) => setSdPct(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>GST (%)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={gstPct}
                    onChange={(e) => setGstPct(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Reg. Fee (%)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={regPct}
                    onChange={(e) => setRegPct(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Reg. Cap (₹)</Label>
                  <Input
                    type="number"
                    value={regCap}
                    onChange={(e) => setRegCap(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSdPct(5)}
                >
                  Woman Buyer (5%)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setGstPct(0)}
                >
                  Ready Possession (0% GST)
                </Button>
              </div>
              <Button
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() =>
                  shareOnWhatsApp(
                    `Stamp Duty & GST Breakdown:\n• Agreement Value: ${fmtFullINR(
                      sdValue
                    )}\n• Stamp Duty (${sdPct}%): ${fmtFullINR(
                      sdResult.stampDuty
                    )}\n• Registration: ${fmtFullINR(
                      sdResult.registrationFee
                    )}\n• GST (${gstPct}%): ${fmtFullINR(
                      sdResult.gst
                    )}\n*Total All-In Price: ${fmtFullINR(sdResult.allInPrice)}*`
                  )
                }
              >
                <MessageCircle className="h-4 w-4" />
                Share on WhatsApp
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">
                Government Taxes & Total Outflow
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Agreement Value</span>
                  <span className="font-medium">{fmtFullINR(sdValue)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Stamp Duty ({sdPct}%)
                  </span>
                  <span className="font-medium">
                    {fmtFullINR(sdResult.stampDuty)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Registration</span>
                  <span className="font-medium">
                    {fmtFullINR(sdResult.registrationFee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">GST ({gstPct}%)</span>
                  <span className="font-medium">{fmtFullINR(sdResult.gst)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 font-semibold">
                  <span>Total Govt. Taxes</span>
                  <span className="text-amber-600">
                    {fmtFullINR(sdResult.totalTaxes)}
                  </span>
                </div>
                <div className="rounded-xl bg-indigo-50 p-3 dark:bg-indigo-950/60">
                  <p className="text-xs text-muted-foreground">All-In Cost</p>
                  <p className="text-xl font-bold text-indigo-700 dark:text-indigo-300">
                    {fmtFullINR(sdResult.allInPrice)}
                  </p>
                </div>
              </div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Agreement", value: sdValue },
                        { name: "Stamp Duty", value: sdResult.stampDuty },
                        { name: "GST", value: sdResult.gst },
                        {
                          name: "Registration",
                          value: sdResult.registrationFee,
                        },
                      ]}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={72}
                    >
                      <Cell fill="#6366f1" />
                      <Cell fill="#f59e0b" />
                      <Cell fill="#10b981" />
                      <Cell fill="#0ea5e9" />
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => fmtFullINR(v)}
                      contentStyle={CHART_TOOLTIP_STYLE}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 5. AREA CONVERTER */}
      {!embedded && activeTab === "area" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Area & Loading Inputs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="space-y-1.5">
                <Label>Area Value</Label>
                <Input
                  type="number"
                  value={areaVal}
                  onChange={(e) => setAreaVal(Number(e.target.value) || 0)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Area Type</Label>
                  <Select
                    value={areaBasis}
                    onChange={(e) =>
                      setAreaBasis(
                        e.target.value as "carpet" | "builtup" | "super_builtup"
                      )
                    }
                  >
                    <option value="carpet">Carpet Area</option>
                    <option value="builtup">Built-up Area</option>
                    <option value="super_builtup">Super Built-up</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Unit</Label>
                  <Select
                    value={areaUnit}
                    onChange={(e) =>
                      setAreaUnit(e.target.value as "sqft" | "sqm")
                    }
                  >
                    <option value="sqft">sq. ft</option>
                    <option value="sqm">sq. m</option>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Builder Loading (%)</Label>
                <Input
                  type="number"
                  value={loadingPct}
                  onChange={(e) => setLoadingPct(Number(e.target.value) || 0)}
                />
              </div>
              <Button
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() =>
                  shareOnWhatsApp(
                    `Area Conversion (${loadingPct}% loading):\n• Carpet: ${areaResult.carpetSqft} sq.ft (${areaResult.carpetSqm} sq.m)\n• Built-up: ${areaResult.builtupSqft} sq.ft (${areaResult.builtupSqm} sq.m)\n• Super Built-up: ${areaResult.superBuiltupSqft} sq.ft (${areaResult.superBuiltupSqm} sq.m)`
                  )
                }
              >
                <MessageCircle className="h-4 w-4" />
                Share on WhatsApp
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">
                Converted Dimensions (sq.ft & sq.m)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">RERA Carpet</p>
                  <p className="mt-1 text-lg font-bold text-indigo-600 dark:text-indigo-400">
                    {areaResult.carpetSqft} sq.ft
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {areaResult.carpetSqm} sq.m
                  </p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Built-up</p>
                  <p className="mt-1 text-lg font-bold">
                    {areaResult.builtupSqft} sq.ft
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {areaResult.builtupSqm} sq.m
                  </p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Super Built-up</p>
                  <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {areaResult.superBuiltupSqft} sq.ft
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {areaResult.superBuiltupSqm} sq.m
                  </p>
                </div>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      { label: "Carpet", sqft: areaResult.carpetSqft },
                      { label: "Built-up", sqft: areaResult.builtupSqft },
                      {
                        label: "Super Built-up",
                        sqft: areaResult.superBuiltupSqft,
                      },
                    ]}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Bar dataKey="sqft" name="Sq. Ft" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 6. RENT VS BUY + ROI */}
      {!embedded && activeTab === "rent_vs_buy" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                10-Year Rent vs Buy Inputs
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>Property Price (₹)</Label>
                <Input
                  type="number"
                  value={rvbPrice}
                  onChange={(e) => setRvbPrice(Number(e.target.value) || 0)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Down Payment (%)</Label>
                  <Input
                    type="number"
                    value={rvbDownPct}
                    onChange={(e) => setRvbDownPct(Number(e.target.value) || 20)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Loan Rate (%)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={rvbRate}
                    onChange={(e) => setRvbRate(Number(e.target.value) || 8.5)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Monthly Rent (₹)</Label>
                  <Input
                    type="number"
                    value={rvbRent}
                    onChange={(e) => setRvbRent(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Loan Tenure (Yrs)</Label>
                  <Input
                    type="number"
                    value={rvbTenure}
                    onChange={(e) => setRvbTenure(Number(e.target.value) || 20)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Rent Hike (%/yr)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={rvbRentEsc}
                    onChange={(e) => setRvbRentEsc(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Appreciation (%/yr)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={rvbApprec}
                    onChange={(e) => setRvbApprec(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
              <Button
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() =>
                  shareOnWhatsApp(
                    `Rent vs Buy ROI Analysis (${formatINRCompact(
                      rvbPrice
                    )}):\n• Gross Rental Yield: ${
                      rvbResult.annualRentalYieldPct
                    }%\n• Year 5 Buy Net Worth: ${formatINRCompact(
                      rvbResult.year5?.buyNetWorth
                    )}\n• Year 10 Buy Net Worth: ${formatINRCompact(
                      rvbResult.year10?.buyNetWorth
                    )} vs Rent Corpus ${formatINRCompact(
                      rvbResult.year10?.rentNetWorth
                    )}`
                  )
                }
              >
                <MessageCircle className="h-4 w-4" />
                Share on WhatsApp
              </Button>
            </CardContent>
          </Card>

          <div className="min-w-0 space-y-4 lg:col-span-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Rental Yield</p>
                <p className="mt-1 text-xl font-bold">
                  {rvbResult.annualRentalYieldPct}%
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">
                  5-Yr Buy Net Worth
                </p>
                <p className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {formatINRCompact(rvbResult.year5?.buyNetWorth)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">
                  10-Yr Buy Net Worth
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {formatINRCompact(rvbResult.year10?.buyNetWorth)}
                </p>
              </Card>
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  10-Year Net Wealth Projection (Buy vs Rent)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={rvbResult.series}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis
                      dataKey="year"
                      tickFormatter={(y: number) => `Yr ${y}`}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis
                      tickFormatter={(v: number) =>
                        `₹${(v / 10000000).toFixed(1)}Cr`
                      }
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(v: number) => fmtFullINR(v)}
                      contentStyle={CHART_TOOLTIP_STYLE}
                    />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="buyNetWorth"
                      name="Buy Net Worth"
                      stroke="#6366f1"
                      strokeWidth={2.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="rentNetWorth"
                      name="Rent + Invest Corpus"
                      stroke="#10b981"
                      strokeWidth={2.5}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* 7. PREPAYMENT CALCULATOR */}
      {!embedded && activeTab === "prepayment" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Prepayment Parameters
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="space-y-1.5">
                <Label>Loan Principal (₹)</Label>
                <Input
                  type="number"
                  value={prepPrincipal}
                  onChange={(e) => setPrepPrincipal(Number(e.target.value) || 0)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Rate (%)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={prepRate}
                    onChange={(e) => setPrepRate(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tenure (Yrs)</Label>
                  <Input
                    type="number"
                    value={prepTenure}
                    onChange={(e) =>
                      setPrepTenure(Math.max(1, Number(e.target.value) || 1))
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Extra Monthly Payment (₹)</Label>
                <Input
                  type="number"
                  value={prepExtraMonthly}
                  onChange={(e) =>
                    setPrepExtraMonthly(Number(e.target.value) || 0)
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>One-Time Lump Sum (₹)</Label>
                <Input
                  type="number"
                  value={prepLumpSum}
                  onChange={(e) => setPrepLumpSum(Number(e.target.value) || 0)}
                />
              </div>
              <Button
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() =>
                  shareOnWhatsApp(
                    `Loan Prepayment Savings:\n• Extra Monthly: ${fmtFullINR(
                      prepExtraMonthly
                    )} + Lump Sum: ${fmtFullINR(
                      prepLumpSum
                    )}\n• Interest Saved: ${fmtFullINR(
                      prepResult.interestSaved
                    )} (${formatINRCompact(
                      prepResult.interestSaved
                    )})\n• Tenure Reduced: ${prepResult.monthsReduced} months (${(
                      prepResult.monthsReduced / 12
                    ).toFixed(1)} years)`
                  )
                }
              >
                <MessageCircle className="h-4 w-4" />
                Share on WhatsApp
              </Button>
            </CardContent>
          </Card>

          <div className="min-w-0 space-y-4 lg:col-span-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Interest Saved</p>
                <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {formatINRCompact(prepResult.interestSaved)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Tenure Reduced</p>
                <p className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {prepResult.monthsReduced} mos
                </p>
                <Badge variant="secondary" className="mt-1 text-[10px]">
                  {(prepResult.monthsReduced / 12).toFixed(1)} yrs faster
                </Badge>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">New Tenure</p>
                <p className="mt-1 text-xl font-bold">
                  {(prepResult.newMonths / 12).toFixed(1)} yrs
                </p>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Total Interest Comparison
                </CardTitle>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      {
                        name: "Original Loan",
                        interest: prepResult.baseTotalInterest,
                      },
                      {
                        name: "With Prepayment",
                        interest: prepResult.newTotalInterest,
                      },
                    ]}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis
                      tickFormatter={(v: number) =>
                        `₹${(v / 100000).toFixed(0)}L`
                      }
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(v: number) => fmtFullINR(v)}
                      contentStyle={CHART_TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="interest"
                      name="Total Interest"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
