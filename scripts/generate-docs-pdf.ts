/**
 * Generates an easy-to-understand PDF User & Setup Guide for PropFlow CRM.
 * Output: docs/PropFlow-CRM-User-Guide.pdf
 */

import fs from "fs";
import path from "path";
import { jsPDF } from "jspdf";

function buildUserGuidePdf(outPath: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentW = pageW - margin * 2;
  let y = 0;

  const COLORS = {
    indigo: [79, 70, 229] as [number, number, number],
    indigoLight: [238, 242, 255] as [number, number, number],
    emerald: [16, 185, 129] as [number, number, number],
    emeraldLight: [236, 253, 245] as [number, number, number],
    slateDark: [15, 23, 42] as [number, number, number],
    slateMid: [71, 85, 105] as [number, number, number],
    slateLight: [248, 250, 252] as [number, number, number],
    border: [226, 232, 240] as [number, number, number],
    amberBg: [255, 251, 235] as [number, number, number],
    amberBorder: [253, 230, 138] as [number, number, number],
  };

  let pageNumber = 1;

  function drawFooter() {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.slateMid);
    doc.text(
      "PropFlow Real Estate CRM — Simple User & Setup Guide",
      margin,
      pageH - 24
    );
    doc.text(`Page ${pageNumber}`, pageW - margin, pageH - 24, {
      align: "right",
    });
  }

  function newPage(sectionBanner?: string) {
    drawFooter();
    doc.addPage();
    pageNumber++;
    y = 44;
    if (sectionBanner) {
      doc.setFillColor(...COLORS.indigoLight);
      doc.roundedRect(margin, y - 16, contentW, 24, 5, 5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...COLORS.indigo);
      doc.text(sectionBanner.toUpperCase(), margin + 10, y);
      y += 26;
    }
  }

  function ensureSpace(neededPt: number, sectionBanner?: string) {
    if (y + neededPt > pageH - 48) {
      newPage(sectionBanner);
    }
  }

  function addSectionTitle(num: string, title: string, banner?: string) {
    ensureSpace(50, banner);
    doc.setFillColor(...COLORS.indigo);
    doc.roundedRect(margin, y, 22, 22, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(num, margin + 11, y + 15, { align: "center" });

    doc.setTextColor(...COLORS.slateDark);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(title, margin + 30, y + 16);
    y += 32;
  }

  function addParagraph(text: string, fontSize = 10, color = COLORS.slateMid) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentW) as string[];
    ensureSpace(lines.length * (fontSize + 4) + 6);
    doc.text(lines, margin, y);
    y += lines.length * (fontSize + 4) + 6;
  }

  function addBullets(
    items: { bold: string; text: string }[],
    banner?: string
  ) {
    for (const item of items) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      const descLines = doc.splitTextToSize(item.text, contentW - 16) as string[];
      ensureSpace(15 + descLines.length * 13 + 6, banner);

      doc.setFillColor(...COLORS.indigo);
      doc.circle(margin + 5, y - 3, 2.2, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...COLORS.slateDark);
      doc.text(item.bold, margin + 15, y);
      y += 14;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(...COLORS.slateMid);
      doc.text(descLines, margin + 15, y);
      y += descLines.length * 13 + 6;
    }
    y += 4;
  }

  function addInfoBox(
    title: string,
    body: string,
    bg = COLORS.indigoLight,
    border = COLORS.indigo
  ) {
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(body, contentW - 24) as string[];
    const boxH = 26 + lines.length * 13 + 10;
    ensureSpace(boxH + 8);

    doc.setFillColor(...bg);
    doc.setDrawColor(...border);
    doc.roundedRect(margin, y, contentW, boxH, 8, 8, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.slateDark);
    doc.text(title, margin + 12, y + 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.slateMid);
    doc.text(lines, margin + 12, y + 34);
    y += boxH + 12;
  }

  function addSimpleTable(
    headers: [string, string, string],
    rows: [string, string, string][],
    colWidths: [number, number, number]
  ) {
    ensureSpace(40);
    doc.setFillColor(...COLORS.slateLight);
    doc.setDrawColor(...COLORS.border);
    doc.rect(margin, y, contentW, 24, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.slateDark);
    doc.text(headers[0], margin + 8, y + 16);
    doc.text(headers[1], margin + colWidths[0] + 8, y + 16);
    doc.text(headers[2], margin + colWidths[0] + colWidths[1] + 8, y + 16);
    y += 24;

    for (const row of rows) {
      const c1 = doc.splitTextToSize(row[0], colWidths[0] - 12) as string[];
      const c2 = doc.splitTextToSize(row[1], colWidths[1] - 12) as string[];
      const c3 = doc.splitTextToSize(row[2], colWidths[2] - 12) as string[];
      const maxLines = Math.max(c1.length, c2.length, c3.length);
      const rowH = maxLines * 13 + 10;

      ensureSpace(rowH);
      doc.setDrawColor(...COLORS.border);
      doc.rect(margin, y, contentW, rowH, "S");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.indigo);
      doc.text(c1, margin + 8, y + 14);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(...COLORS.slateDark);
      doc.text(c2, margin + colWidths[0] + 8, y + 14);

      doc.setTextColor(...COLORS.slateMid);
      doc.text(c3, margin + colWidths[0] + colWidths[1] + 8, y + 14);
      y += rowH;
    }
    y += 12;
  }

  // ==========================================================================
  // PAGE 1: COVER & SIMPLE OVERVIEW
  // ==========================================================================
  doc.setFillColor(...COLORS.indigo);
  doc.rect(0, 0, pageW, 138, "F");

  // White badge icon
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, 32, 52, 52, 12, 12, "F");
  doc.setFillColor(...COLORS.indigo);
  doc.rect(margin + 14, 48, 10, 24, "F");
  doc.rect(margin + 27, 42, 11, 30, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text("PropFlow Real Estate CRM", margin + 68, 56);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text(
    "Easy-to-Understand Guide for Sales Teams, Managers & Admins",
    margin + 68,
    78
  );
  doc.setFontSize(9.5);
  doc.text(
    "Mobile-First • Meta Lead Ads • Inventory • Calculators • Deals • Supabase",
    margin + 68,
    102
  );

  y = 166;

  addSectionTitle("1", "What Is PropFlow CRM? (In Plain English)");
  addParagraph(
    "PropFlow CRM is a complete mobile and desktop workspace built specifically for Indian real estate teams. Instead of juggling Excel sheets, WhatsApp chats, and paper diaries, every property buyer enquiry lands in one place—automatically scored, assigned to an advisor, and tracked from first phone call to final flat booking and commission."
  );

  addInfoBox(
    "Why Teams Love It",
    "• Every Indian phone number is automatically cleaned to +91XXXXXXXXXX so duplicates are caught.\n• New Meta (Facebook/Instagram) leads trigger an instant toast + chime sound in your browser.\n• Works smoothly on phones (bottom menu + installable PWA) as well as laptops (Ctrl+K search).",
    COLORS.emeraldLight,
    COLORS.emerald
  );

  addSectionTitle("2", "Quick Map: Which Page Does What?");
  addSimpleTable(
    ["Page / Tab", "Who Uses It", "What You Do Here"],
    [
      [
        "/today",
        "Everyone (Start Here)",
        "See follow-ups due today, overdue alerts, 48h untouched leads, Hot leads & new Meta leads.",
      ],
      [
        "/dashboard",
        "Managers & Owners",
        "View KPIs, daily lead trends, source pie chart, campaign CPL, and Best Performing Agents.",
      ],
      [
        "/leads",
        "Sales Team",
        "Search, filter, paginate (10/20/50), bulk assign, bulk status update, delete, or export Excel/CSV.",
      ],
      [
        "/pipeline",
        "Sales Team",
        "Drag-and-drop Kanban board (New -> Contacted -> Site Visit -> Negotiation -> Won/Lost).",
      ],
      [
        "/inventory",
        "Sales & Inventory",
        "Colour-coded apartment grid (Green = Available, Amber = Hold, Grey = Sold) + public links.",
      ],
      [
        "/visits",
        "Sales & Field Team",
        "Week/Month calendar to schedule site visits and send 1-tap WhatsApp confirmations/reminders.",
      ],
      [
        "/deals",
        "Managers & Accounts",
        "Track closed deals, commission %, and payment milestones (Token, Booking, Agreement, Reg.).",
      ],
      [
        "/tools",
        "Sales Advisors",
        "7 calculators (EMI, Eligibility, Stamp Duty, PDF Cost Sheet, Area, Rent vs Buy, Prepayment).",
      ],
      [
        "/agents & /leaderboard",
        "Team Leads",
        "Create unique agents, track live calls/visits/notes per agent, and rank top performers.",
      ],
      [
        "/import & /meta & /settings",
        "Admins",
        "Import Excel/CSV, connect Meta Lead Ads & 30-day spend sync, WhatsApp templates & full backups.",
      ],
    ],
    [115, 105, contentW - 220]
  );

  // ==========================================================================
  // PAGE 2: DAILY WORKFLOW FOR SALES AGENTS
  // ==========================================================================
  newPage("Daily Sales Guide");

  addSectionTitle("3", "Your 5-Minute Morning Routine (/today)", "Daily Sales Guide");
  addBullets(
    [
      {
        bold: "Step 1 — Clear Red Alerts",
        text: "Look for the red 'Overdue' banner and 'No contact in 48h' badges. Tap Call or WhatsApp directly from the card.",
      },
      {
        bold: "Step 2 — Prioritise Hot Leads",
        text: "Every lead gets an automatic 0–100 score (Hot 70+, Warm 40–69, Cold <40) based on budget match, response speed, and site visits.",
      },
      {
        bold: "Step 3 — Check Fresh Meta Leads",
        text: "Review enquiries that arrived from Facebook & Instagram ads since yesterday and call them within 15 minutes.",
      },
    ],
    "Daily Sales Guide"
  );

  addSectionTitle("4", "Working Inside a Lead (/leads/[id])", "Daily Sales Guide");
  addParagraph(
    "Click any buyer's name anywhere in the CRM to open their complete profile:",
    10
  );
  addBullets(
    [
      {
        bold: "1-Click Call & WhatsApp",
        text: "Tap 'Call' to dial on your phone, or pick a saved template under 'WhatsApp Quick Send' (it fills in the buyer's name, project, and BHK automatically).",
      },
      {
        bold: "Matching Inventory Units",
        text: "The CRM automatically finds available flats matching the buyer's budget, BHK, and project—tap 'Share on WhatsApp' to send unit specs.",
      },
      {
        bold: "EMI & Cost Sheet Drawer",
        text: "Click 'EMI & Cost Sheet' in the top bar to calculate monthly EMI or download a branded PDF Cost Sheet quotation prefilled with the lead's budget.",
      },
      {
        bold: "Schedule Visit & Log Notes",
        text: "Book a site visit directly from the lead, log call notes, or set a follow-up date/time (+2 Hours, Tomorrow, +3 Days). Every action recalculates the Lead Score.",
      },
      {
        bold: "Document Vault",
        text: "Privately upload buyer KYC (PAN/Aadhaar), payment receipts, and agreements—preview or download securely anytime.",
      },
    ],
    "Daily Sales Guide"
  );

  addSectionTitle("5", "Closing a Deal & Tracking Commissions (/deals)", "Daily Sales Guide");
  addParagraph(
    "When you move a lead's status to 'Won' (either in Lead Detail or by dragging their card to Won on the Kanban Pipeline), PropFlow CRM asks if you want to create a Deal:",
    10
  );
  addBullets(
    [
      {
        bold: "Select Unit & Final Price",
        text: "Pick the sold unit (automatically marks it 'Sold' in Inventory) and enter your brokerage % (e.g., 2%).",
      },
      {
        bold: "4 Payment Milestones",
        text: "Track Token, Booking, Agreement, and Registration due dates. Check off each milestone as payments arrive to update Received vs Pending totals on /deals.",
      },
    ],
    "Daily Sales Guide"
  );

  // ==========================================================================
  // PAGE 3: TOOLS, INVENTORY, AGENTS & META ADS
  // ==========================================================================
  newPage("Tools, Inventory & Team Management");

  addSectionTitle("6", "Built-In Financial Calculators (/tools)", "Tools, Inventory & Team Management");
  addBullets(
    [
      {
        bold: "EMI & Prepayment",
        text: "Shows monthly EMI, pie chart, yearly amortization schedule, and how much interest/tenure a buyer saves with extra payments.",
      },
      {
        bold: "Loan Eligibility",
        text: "Enter monthly income and existing EMIs to calculate max bank loan and recommended property budget (80% LTV).",
      },
      {
        bold: "Maharashtra Stamp Duty & GST",
        text: "Pre-filled with 6% Stamp Duty (or 5% Woman Buyer button), 1% Registration capped at Rs. 30,000, and 5% GST—all editable.",
      },
      {
        bold: "Branded PDF Cost Sheet",
        text: "Combines carpet area, rate/sq.ft, floor rise, parking, PLC, GST, and stamp duty into a clean PDF quotation with your project and buyer name.",
      },
      {
        bold: "Area & Rent vs Buy ROI",
        text: "Convert Carpet / Built-up / Super Built-up (sq.ft <-> sq.m) and show buyers a 10-year Rent vs Buy wealth chart. Every tool has a WhatsApp Share button.",
      },
    ],
    "Tools, Inventory & Team Management"
  );

  addSectionTitle("7", "Inventory & Public Project Enquiry Pages", "Tools, Inventory & Team Management");
  addBullets(
    [
      {
        bold: "Stacking Grid (/inventory)",
        text: "View towers floor-by-floor with color-coded cards (Green = Available, Amber = On Hold, Grey = Sold). Click any unit to update status or see matching buyers.",
      },
      {
        bold: "Public Lead Form (/enquiry/[project-slug])",
        text: "Every project automatically gets a shareable landing page (e.g., /enquiry/lodha-park) with +91 phone validation, honeypot spam trap, and rate limiting.",
      },
    ],
    "Tools, Inventory & Team Management"
  );

  addSectionTitle("8", "Agents, Activity Tracking & Leaderboard", "Tools, Inventory & Team Management");
  addBullets(
    [
      {
        bold: "Unique Agent Creation",
        text: "Create agents on /agents, /settings, or directly by clicking '+ New' beside any 'Assign Agent' dropdown. Duplicate phone numbers or emails are blocked automatically.",
      },
      {
        bold: "Track What Agents Are Doing (/agents)",
        text: "See assigned leads, hot leads, calls logged, visits completed, revenue, and a filterable Live Activity feed across the entire team.",
      },
      {
        bold: "Best Performers (/dashboard & /leaderboard)",
        text: "The top 4 performing agents appear right on /dashboard, with full 7-day and 30-day rankings on /leaderboard.",
      },
    ],
    "Tools, Inventory & Team Management"
  );

  // ==========================================================================
  // PAGE 4: IMPORT/EXPORT, META ADS, SHORTCUTS & SETUP
  // ==========================================================================
  newPage("Import, Meta Ads & Quick Setup");

  addSectionTitle("9", "Excel / CSV Import, Full Backup & Meta Ads", "Import, Meta Ads & Quick Setup");
  addBullets(
    [
      {
        bold: "Import Leads (/import)",
        text: "Drop any .xlsx or .csv file, download the sample template, auto-map columns, preview +91 phone checks, and choose Skip or Update for duplicates.",
      },
      {
        bold: "Export to Excel (/leads, /meta, /settings)",
        text: "Export filtered/selected leads as CSV or .xlsx, or download a 5-sheet Full CRM Workbook (Leads, Activities, Agents, Meta Stats, WhatsApp Templates).",
      },
      {
        bold: "Meta Ads & ROI (/meta)",
        text: "Connect your Facebook Page ID, Ad Account ID, and Token (encrypted with AES-256-GCM). Click 'Sync Now' to view Spend, CPL, Cost Per Visit, Cost Per Booking, and Best/Worst campaigns.",
      },
    ],
    "Import, Meta Ads & Quick Setup"
  );

  addSectionTitle("10", "Shortcuts, Language & Mobile App (PWA)", "Import, Meta Ads & Quick Setup");
  addBullets(
    [
      {
        bold: "Command Palette (Ctrl+K / Cmd+K)",
        text: "Instantly search any lead by name, phone, or project, or jump to any page from anywhere in the CRM.",
      },
      {
        bold: "Keyboard Shortcuts",
        text: "Press N to Quick Add Lead, ? to view all shortcuts, or G then T/D/L/P/I/V/C/K/A/B/M/S to navigate pages.",
      },
      {
        bold: "English / Hindi & Dark Mode",
        text: "Use the EN / Hindi toggle button in the top bar or sidebar to switch UI labels, and the Sun/Moon icon for Dark Mode.",
      },
      {
        bold: "Install on Mobile",
        text: "Open in Chrome/Safari on your phone and tap 'Add to Home Screen' to install PropFlow CRM as an app.",
      },
    ],
    "Import, Meta Ads & Quick Setup"
  );

  addSectionTitle("11", "5-Step Setup Checklist (For Admins / Developers)", "Import, Meta Ads & Quick Setup");
  addSimpleTable(
    ["Step", "Action", "Command / Location"],
    [
      [
        "1. Keys",
        "Add Supabase URL, Anon Key, Service Role Key & Meta tokens.",
        "Copy .env.example -> .env.local",
      ],
      [
        "2. Database",
        "Create tables, RLS policies, grants & lead-documents Storage bucket.",
        "Run 001_init.sql & 002_crm_extensions.sql in Supabase SQL Editor",
      ],
      [
        "3. Demo Data",
        "Populate 40 leads, 4 projects, 60 units, 12 visits, 5 deals & stats.",
        "npm run seed",
      ],
      [
        "4. Run / Build",
        "Start local server or run full verification suite.",
        "npm run dev  |  npm test && npm run build",
      ],
      [
        "5. Deploy",
        "Push to GitHub & import in Vercel with .env.local variables.",
        "Set Meta Webhook URL to https://your-app.vercel.app/api/meta/webhook",
      ],
    ],
    [80, 220, contentW - 300]
  );

  drawFooter();

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const pdfBytes = Buffer.from(doc.output("arraybuffer"));
  fs.writeFileSync(outPath, pdfBytes);
  console.log(`Generated PDF documentation at: ${outPath} (${pdfBytes.length} bytes)`);
}

const target = path.resolve(process.cwd(), "docs", "PropFlow-CRM-User-Guide.pdf");
buildUserGuidePdf(target);
