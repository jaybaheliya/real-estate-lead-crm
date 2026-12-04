import { jsPDF } from "jspdf";
import type { CostSheetResult } from "./calculators";

export interface CostSheetPdfInput {
  companyName?: string;
  projectName: string;
  leadName: string;
  unitLabel?: string;
  carpetArea: number;
  ratePerSqft: number;
  floorNo: number;
  parkingCount: number;
  gstPct: number;
  stampDutyPct: number;
  result: CostSheetResult;
}

function fmtInr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-IN")}`;
}

export function exportCostSheetPdf(input: CostSheetPdfInput) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const company = input.companyName || "PropFlow Realty Advisors";

  // Header Banner (Indigo)
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 92, "F");

  // Branded Geometric Building Logo Badge
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(40, 24, 42, 42, 8, 8, "F");
  doc.setFillColor(79, 70, 229);
  doc.rect(50, 36, 9, 22, "F");
  doc.rect(62, 30, 10, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(company, 96, 44);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("OFFICIAL COST SHEET & PRICE QUOTATION", 96, 62);

  // Meta Info Box
  doc.setTextColor(15, 23, 42);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(40, 112, pageWidth - 80, 78, 8, 8, "F");
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(40, 112, pageWidth - 80, 78, 8, 8, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Prepared For:", 56, 134);
  doc.text("Project:", 56, 154);
  doc.text("Date:", 56, 174);

  doc.setFont("helvetica", "normal");
  doc.text(input.leadName || "Valued Homebuyer", 140, 134);
  doc.text(input.projectName || "Premium Residence", 140, 154);
  doc.text(new Date().toLocaleDateString("en-IN"), 140, 174);

  doc.setFont("helvetica", "bold");
  doc.text("Carpet Area:", 330, 134);
  doc.text("Floor / Unit:", 330, 154);
  doc.text("Car Parking:", 330, 174);

  doc.setFont("helvetica", "normal");
  doc.text(`${input.carpetArea} sq.ft`, 415, 134);
  doc.text(
    input.unitLabel
      ? `${input.unitLabel} (Floor ${input.floorNo})`
      : `Floor ${input.floorNo}`,
    415,
    154
  );
  doc.text(`${input.parkingCount} Slot(s)`, 415, 174);

  // Itemized Table
  let y = 220;
  doc.setFillColor(241, 245, 249);
  doc.rect(40, y, pageWidth - 80, 28, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Cost Component", 56, y + 18);
  doc.text("Amount (INR)", pageWidth - 56, y + 18, { align: "right" });
  y += 28;

  const rows: [string, string, boolean?][] = [
    [
      `Basic Consideration (${input.carpetArea} sq.ft x ${fmtInr(
        input.ratePerSqft
      )})`,
      fmtInr(input.result.basePrice),
    ],
    [
      `Floor Rise Charges (Floor ${input.floorNo})`,
      fmtInr(input.result.floorRiseTotal),
    ],
    [
      `Covered Car Parking (${input.parkingCount} slot/s)`,
      fmtInr(input.result.parkingTotal),
    ],
    [
      "Preferred Location Charges (PLC)",
      fmtInr(input.result.plcAmount),
    ],
    ["Agreement Value (Sub-Total)", fmtInr(input.result.agreementValue), true],
    [`GST (${input.gstPct}%)`, fmtInr(input.result.gst)],
    [`Stamp Duty (${input.stampDutyPct}%)`, fmtInr(input.result.stampDuty)],
    ["Registration Charges", fmtInr(input.result.registrationFee)],
  ];

  rows.forEach(([label, val, highlight], idx) => {
    if (highlight) {
      doc.setFillColor(238, 242, 255);
      doc.rect(40, y, pageWidth - 80, 28, "F");
      doc.setFont("helvetica", "bold");
    } else {
      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 252);
        doc.rect(40, y, pageWidth - 80, 26, "F");
      }
      doc.setFont("helvetica", "normal");
    }
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(label, 56, y + 18);
    doc.text(val, pageWidth - 56, y + 18, { align: "right" });
    y += highlight ? 28 : 26;
  });

  // Grand Total Bar
  y += 12;
  doc.setFillColor(16, 185, 129);
  doc.roundedRect(40, y, pageWidth - 80, 38, 6, 6, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("ALL-IN FINAL PROPERTY PRICE", 56, y + 23);
  doc.text(fmtInr(input.result.finalPrice), pageWidth - 56, y + 23, {
    align: "right",
  });

  // Footer
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    "Note: This quotation is an estimate for discussion purposes. Government taxes & duties are payable at actuals on registration.",
    40,
    y + 72
  );
  doc.text(
    `Generated via PropFlow CRM • ${new Date().toLocaleString("en-IN")}`,
    40,
    y + 88
  );

  const safeSlug = (input.projectName || "cost-sheet")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  doc.save(`${safeSlug}-quotation.pdf`);
}
