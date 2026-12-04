"use client";

import * as React from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  MAPPABLE_FIELDS,
  autoGuessColumnMapping,
  transformMappedRows,
  type MappableLeadField,
} from "@/lib/import-mapper";
import { formatBudgetRange } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

interface ImportSummary {
  totalReceived: number;
  insertedCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  invalidPhoneCount: number;
}

export function ImportWizard() {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [rawRows, setRawRows] = React.useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = React.useState<Record<string, MappableLeadField>>({});
  const [duplicateMode, setDuplicateMode] = React.useState<"skip" | "update">("skip");
  const [existingPhones, setExistingPhones] = React.useState<Set<string>>(new Set());
  const [importing, setImporting] = React.useState(false);
  const [summary, setSummary] = React.useState<ImportSummary | null>(null);

  const transformed = React.useMemo(() => {
    if (rawRows.length === 0) return { valid: [], invalid: [] };
    return transformMappedRows(rawRows, mapping);
  }, [rawRows, mapping]);

  // Pre-check existing CRM phones so users see duplicates before importing
  React.useEffect(() => {
    let cancelled = false;
    async function checkExisting() {
      if (transformed.valid.length === 0) {
        setExistingPhones(new Set());
        return;
      }
      const phones = Array.from(
        new Set(transformed.valid.map((r) => r.phone))
      ).slice(0, 500);

      try {
        const supabase = createClient();
        const found = new Set<string>();
        for (let i = 0; i < phones.length; i += 200) {
          const { data } = await supabase
            .from("leads")
            .select("phone")
            .in("phone", phones.slice(i, i + 200));
          data?.forEach((d) => found.add(d.phone));
        }
        if (!cancelled) setExistingPhones(found);
      } catch {
        // Ignore preview check errors
      }
    }
    checkExisting();
    return () => {
      cancelled = true;
    };
  }, [transformed.valid]);

  function handleDownloadSample() {
    const sampleData = [
      {
        "Full Name": "Siddharth Kulkarni",
        "Mobile Number": "9820456789",
        Email: "siddharth.k@example.com",
        "Project Interest": "Lodha Park Trump Tower",
        BHK: "3 BHK",
        Location: "Worli",
        "Budget Min": "3.2 Cr",
        "Budget Max": "4.5 Cr",
        Campaign: "Mumbai South Luxury Q4",
        Notes: "Looking for sea-facing higher floor",
      },
      {
        "Full Name": "Meera Iyer",
        "Mobile Number": "+91 98192 33445",
        Email: "meera.iyer@example.com",
        "Project Interest": "Hiranandani Gardens",
        BHK: "2 BHK",
        Location: "Powai",
        "Budget Min": "1.6 Cr",
        "Budget Max": "2.1 Cr",
        Campaign: "Powai Festive Offer",
        Notes: "Site visit requested for Saturday",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Leads");
    XLSX.writeFile(wb, "propflow-sample-leads.xlsx");
  }

  async function processFile(file: File) {
    setSummary(null);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        toast.error("No worksheet found in file.");
        return;
      }
      const sheet = workbook.Sheets[firstSheet];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: "",
      });

      if (rows.length === 0) {
        toast.error("The uploaded file has no data rows.");
        return;
      }

      const detectedHeaders = Object.keys(rows[0]);
      setFileName(file.name);
      setHeaders(detectedHeaders);
      setRawRows(rows);
      setMapping(autoGuessColumnMapping(detectedHeaders));
      toast.success(`Loaded ${rows.length} rows from ${file.name}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to parse Excel/CSV file"
      );
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  function resetWizard() {
    setFileName(null);
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setExistingPhones(new Set());
    setSummary(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const hasNameAndPhone =
    Object.values(mapping).includes("name") &&
    Object.values(mapping).includes("phone");

  async function handleImport() {
    if (!hasNameAndPhone) {
      toast.error("Please map both Name and Phone columns before importing.");
      return;
    }
    if (transformed.valid.length === 0) {
      toast.error("No valid rows with Indian phone numbers to import.");
      return;
    }

    setImporting(true);
    try {
      const res = await fetch("/api/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: transformed.valid,
          duplicateMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Import failed");
        return;
      }
      setSummary({
        ...data,
        invalidPhoneCount:
          (data.invalidPhoneCount || 0) + transformed.invalid.length,
      });
      toast.success(
        `Import complete: ${data.insertedCount} added, ${data.updatedCount} updated`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import request failed");
    } finally {
      setImporting(false);
    }
  }

  const duplicateMatchCount = transformed.valid.filter((r) =>
    existingPhones.has(r.phone)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Import Leads (Excel / CSV)
          </h1>
          <p className="text-sm text-muted-foreground">
            Upload broker sheets or portal exports with automatic +91 normalization
            and phone deduplication.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleDownloadSample}>
          <Download className="h-4 w-4" />
          Download Sample .xlsx
        </Button>
      </div>

      {/* Upload Dropzone */}
      {!fileName && (
        <Card>
          <CardContent className="p-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
                dragActive
                  ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30"
                  : "border-border hover:border-indigo-400 hover:bg-muted/40"
              }`}
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <Upload className="h-7 w-7" />
              </div>
              <p className="text-base font-semibold">
                Drop your .xlsx or .csv file here, or click to browse
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Supports up to 2,000 rows per batch. Auto-detects Name, Mobile,
                Project, BHK, Location & Budget.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Mapping & Preview */}
      {fileName && !summary && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base">{fileName}</CardTitle>
                  <CardDescription>
                    {rawRows.length} total rows • {transformed.valid.length} valid
                    • {transformed.invalid.length} invalid phone/name
                  </CardDescription>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={resetWizard}>
                <RefreshCw className="h-3.5 w-3.5" />
                Choose Another File
              </Button>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <h3 className="mb-3 text-sm font-semibold">
                  1. Map Spreadsheet Columns
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {headers.map((header) => (
                    <div
                      key={header}
                      className="flex flex-col gap-1.5 rounded-xl border bg-muted/30 p-3"
                    >
                      <span className="truncate text-xs font-medium text-muted-foreground">
                        Column: <strong className="text-foreground">{header}</strong>
                      </span>
                      <Select
                        value={mapping[header] || "ignore"}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [header]: e.target.value as MappableLeadField,
                          }))
                        }
                      >
                        {MAPPABLE_FIELDS.map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ))}
                </div>
                {!hasNameAndPhone && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive">
                    <AlertCircle className="h-4 w-4" />
                    Map at least Name and Phone to proceed.
                  </p>
                )}
              </div>

              {/* Duplicate Option */}
              <div className="rounded-xl border bg-muted/20 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">
                      2. Duplicate Phone Handling
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {duplicateMatchCount > 0
                        ? `${duplicateMatchCount} rows already match existing leads in your CRM.`
                        : "Duplicates are matched using normalized +91XXXXXXXXXX numbers."}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={duplicateMode === "skip" ? "default" : "outline"}
                      onClick={() => setDuplicateMode("skip")}
                    >
                      Skip Duplicates
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={duplicateMode === "update" ? "default" : "outline"}
                      onClick={() => setDuplicateMode("update")}
                    >
                      Update Existing
                    </Button>
                  </div>
                </div>
              </div>

              {/* Preview Table */}
              <div>
                <h3 className="mb-2 text-sm font-semibold">
                  3. Mapped Preview (First 8 Valid Rows)
                </h3>
                <div className="rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Normalized Phone</TableHead>
                        <TableHead>Project / BHK</TableHead>
                        <TableHead>Budget</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transformed.valid.slice(0, 8).map((row) => {
                        const isDup = existingPhones.has(row.phone);
                        return (
                          <TableRow key={`${row.rowIndex}-${row.phone}`}>
                            <TableCell className="font-medium">
                              {row.name}
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {row.phone}
                            </TableCell>
                            <TableCell className="text-xs">
                              {[row.project_interest, row.bhk, row.location_pref]
                                .filter(Boolean)
                                .join(" • ") || "—"}
                            </TableCell>
                            <TableCell className="text-xs">
                              {formatBudgetRange(row.budget_min, row.budget_max)}
                            </TableCell>
                            <TableCell>
                              {isDup ? (
                                <Badge variant="secondary">
                                  {duplicateMode === "skip"
                                    ? "Will Skip (Duplicate)"
                                    : "Will Update"}
                                </Badge>
                              ) : (
                                <Badge variant="success">Ready to Insert</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Invalid rows callout */}
              {transformed.invalid.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <p className="font-semibold">
                    {transformed.invalid.length} row(s) skipped due to validation
                    issues:
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {transformed.invalid.slice(0, 5).map((inv) => (
                      <li key={inv.rowIndex}>
                        Row {inv.rowIndex} ({inv.name} / {inv.rawPhone}):{" "}
                        {inv.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={resetWizard}>
                  Cancel
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={
                    importing || !hasNameAndPhone || transformed.valid.length === 0
                  }
                >
                  {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                  Import {transformed.valid.length} Valid Leads
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Import Summary */}
      {summary && (
        <Card className="border-emerald-200/80 dark:border-emerald-900/60">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <CardTitle>Import Completed</CardTitle>
                <CardDescription>
                  Processed {fileName} ({summary.totalReceived} valid mapped rows)
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">Inserted</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {summary.insertedCount}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">Updated</p>
                <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                  {summary.updatedCount}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">Skipped Duplicates</p>
                <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {summary.skippedDuplicateCount}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">Invalid Rows</p>
                <p className="mt-1 text-2xl font-bold text-slate-600 dark:text-slate-300">
                  {summary.invalidPhoneCount}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button onClick={resetWizard} variant="outline">
                Import Another File
              </Button>
              <Link href="/leads">
                <Button>
                  View Leads Table
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
