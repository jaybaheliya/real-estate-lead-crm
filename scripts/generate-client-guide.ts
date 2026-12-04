/**
 * Generates an easy-to-understand Client / Buyer Handover Guide (for selling the CRM)
 * in BOTH formats:
 *  1. PDF  -> docs/PropFlow-CRM-Client-Handover-Guide.pdf
 *  2. Word -> docs/PropFlow-CRM-Client-Handover-Guide.docx (editable for your branding)
 *
 * Usage: npm run docs:client
 */

import fs from "fs";
import path from "path";
import { jsPDF } from "jspdf";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

interface GuideSection {
  num: string;
  title: string;
  intro?: string;
  bullets?: { title: string; text: string }[];
  table?: {
    headers: string[];
    rows: string[][];
    colWidthsPct: number[];
  };
  tip?: { title: string; body: string };
}

const CLIENT_SECTIONS: GuideSection[] = [
  {
    num: "1",
    title: "Welcome to Your Real Estate CRM",
    intro:
      "Thank you for choosing PropFlow CRM. This system is built specifically for Indian real estate builders, channel partners, and property brokerages. Unlike monthly per-seat CRMs, you own this entire platform—hosted privately on your own database and cloud account with zero per-user fees.",
    bullets: [
      {
        title: "Zero Lead Leakage",
        text: "Leads from Facebook/Instagram Ads, your project website forms, Excel sheets, and walk-ins all arrive in one central database—with duplicate phone protection (+91XXXXXXXXXX).",
      },
      {
        title: "Built for Indian Real Estate",
        text: "Budgets are displayed in Lakhs and Crores, phone numbers auto-open WhatsApp with ready-made templates, and calculators include Maharashtra Stamp Duty, Registration, and GST defaults.",
      },
      {
        title: "Works on Mobile & Desktop",
        text: "Your sales team can install it directly on Android and iPhone home screens (PWA) with a bottom navigation bar, dark mode, and an English / Hindi UI toggle.",
      },
    ],
  },
  {
    num: "2",
    title: "What Is Included (All Modules at a Glance)",
    table: {
      headers: ["Module", "What It Does for Your Business"],
      colWidthsPct: [28, 72],
      rows: [
        ["Today's Digest (/today)", "Shows every urgent task each morning: overdue callbacks, leads untouched for 48+ hours, Hot buyers, and fresh Meta leads."],
        ["Executive Dashboard (/dashboard)", "Live KPIs (total leads, today's leads, site visits, deals won, conversion %), daily charts, campaign CPL, and Best Performing Agents."],
        ["Leads Directory (/leads)", "Search, filter, paginate (10/20/50), bulk-assign to advisors, bulk-update status, delete, and export to CSV or Excel."],
        ["Kanban Pipeline (/pipeline)", "Visual drag-and-drop deal board across 6 stages: New -> Contacted -> Site Visit -> Negotiation -> Won / Lost."],
        ["Inventory Grid (/inventory)", "Floor-wise apartment chart showing Available (Green), On Hold (Amber), and Sold (Grey) flats—plus auto-matching flats for each buyer."],
        ["Site Visit Scheduler (/visits)", "Week & Month calendar to schedule visits, assign field agents, and send 1-click WhatsApp confirmations and reminders."],
        ["Deals & Commissions (/deals)", "When a lead is marked Won, record unit price, brokerage %, and track Token, Booking, Agreement, and Registration payments."],
        ["7 Financial Calculators (/tools)", "EMI, Loan Eligibility, Stamp Duty & GST, Branded PDF Cost Sheet quotation, Area Converter, Rent vs Buy ROI, and Prepayment—all shareable on WhatsApp."],
        ["Agents & Leaderboard (/agents)", "Create unique sales advisors, watch live calls/visits/notes per agent, and motivate your team with weekly & monthly rankings."],
        ["Meta Lead Ads & ROI (/meta)", "Instant Facebook/Instagram lead capture with live sound alert + 30-day ad spend sync showing Cost per Lead, Visit, and Booking."],
        ["Public Project Forms (/enquiry)", "Shareable landing page per project (e.g., /enquiry/lodha-park) with spam protection that feeds leads straight into your CRM."],
        ["Document Vault (/leads/[id])", "Private cloud folder on every lead to store PAN/Aadhaar KYC, payment receipts, and agreements securely."],
      ],
    },
  },
  {
    num: "3",
    title: "How Your Team Uses PropFlow Every Day",
    bullets: [
      {
        title: "For Sales Advisors (Daily Routine)",
        text: "1) Open /today each morning and clear red 'Overdue' or 'No contact in 48h' leads. 2) Tap Call or WhatsApp directly from the lead card. 3) Share matching flats from Inventory and generate a branded PDF Cost Sheet from the lead's EMI & Cost Sheet drawer. 4) Log every call/visit note—the CRM automatically updates the buyer's Hot/Warm/Cold score.",
      },
      {
        title: "For Sales Managers & Owners",
        text: "1) Check /dashboard to see Best Performing Agents and daily lead trends. 2) Open /agents -> Live Activity to see what each advisor is doing in real time. 3) Review /meta to pause high-cost campaigns and scale your Best ROI ads. 4) Track pending vs received commission milestones on /deals.",
      },
    ],
  },
  {
    num: "4",
    title: "How to Set Up Under Your Brand (5 Easy Steps)",
    intro:
      "You do not need a complicated server setup. Your CRM runs on two free-to-start cloud platforms: Supabase (your private database) and Vercel (your website hosting).",
    bullets: [
      {
        title: "Step 1 — Create Your Private Database (Supabase)",
        text: "Sign up at supabase.com, click New Project (choose Mumbai region), open SQL Editor, and run the two setup files (001_init.sql and 002_crm_extensions.sql). This creates all tables, security rules, and your private Document Vault.",
      },
      {
        title: "Step 2 — Add Your Keys & Deploy (Vercel)",
        text: "Copy your Supabase URL, Anon Key, and Service Role Key into Vercel Environment Variables (or .env.local if running locally) and click Deploy. Your team can log in immediately at /login.",
      },
      {
        title: "Step 3 — Add Your Projects, Flats & Team",
        text: "Go to /inventory to add your real estate projects, towers, and flats. Go to /agents to add your sales advisors (each phone number and email is kept unique). Go to /settings to edit your WhatsApp greeting templates.",
      },
      {
        title: "Step 4 — Import Existing Excel Sheets (Optional)",
        text: "Open /import, upload any old .xlsx or .csv lead sheet, match columns once, and import—duplicates are automatically skipped or updated.",
      },
      {
        title: "Step 5 — Connect Facebook & Instagram Ads",
        text: "Open /meta, enter your Facebook Page ID, Ad Account ID, and Access Token, and point your Meta App Webhook to https://your-domain.com/api/meta/webhook. Leads will now pop up live with a notification chime.",
      },
    ],
  },
  {
    num: "5",
    title: "Frequently Asked Questions (FAQ)",
    bullets: [
      {
        title: "Can we install this as an app on our phones?",
        text: "Yes. Open your CRM link in Chrome (Android) or Safari (iPhone) and tap 'Add to Home Screen'. It runs full-screen like a mobile app.",
      },
      {
        title: "Is our buyer data private and secure?",
        text: "Yes. All tables use Row Level Security (only logged-in team members can view/edit), Meta tokens are encrypted with AES-256-GCM, and KYC documents live in a private encrypted storage bucket.",
      },
      {
        title: "Can we export all our leads and records anytime?",
        text: "Yes. Go to /settings or /leads and click 'Full CRM (.xlsx)' to download a complete 5-sheet Excel workbook containing Leads, Activities, Agents, Meta Stats, and WhatsApp Templates.",
      },
      {
        title: "What keyboard shortcuts are available on laptop/desktop?",
        text: "Press Ctrl+K (or Cmd+K) anywhere to search leads instantly, press N to add a new lead, or press ? to view all shortcuts.",
      },
    ],
  },
  {
    num: "6",
    title: "Buyer Handover Sign-Off Checklist (Fill Before Delivery)",
    intro:
      "You can edit the Word (.docx) version of this guide to fill in your client's live URLs, credentials, and support contact details before handover:",
    table: {
      headers: ["Handover Item", "Details / Status", "Notes"],
      colWidthsPct: [30, 35, 35],
      rows: [
        ["Live CRM Web URL", "https://________________________", "Deployed on Vercel"],
        ["Admin Login Email", "________________________________", "Created in Supabase Auth"],
        ["Supabase Project", "________________________________", "Region: Mumbai (ap-south-1)"],
        ["Company / Brand Name", "PropFlow CRM (Customisable)", "Shown on PDF Cost Sheets"],
        ["Meta Page Connected", "[  ] Yes   [  ] Pending", "Configured on /meta"],
        ["Support Contact", "________________________________", "WhatsApp / Email for support"],
      ],
    },
    tip: {
      title: "Tip for Resellers",
      body: "Open PropFlow-CRM-Client-Handover-Guide.docx in Microsoft Word or Google Docs to swap in your agency logo, fill out Section 6 above, and export a customized PDF for each client!",
    },
  },
];

function generateClientPdf(outPath: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentW = pageW - margin * 2;
  let y = 0;
  let pageNum = 1;

  const C = {
    indigo: [79, 70, 229] as [number, number, number],
    emerald: [16, 185, 129] as [number, number, number],
    emeraldBg: [236, 253, 245] as [number, number, number],
    slateDark: [15, 23, 42] as [number, number, number],
    slateMid: [71, 85, 105] as [number, number, number],
    slateLight: [248, 250, 252] as [number, number, number],
    border: [226, 232, 240] as [number, number, number],
  };

  function footer() {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...C.slateMid);
    doc.text(
      "PropFlow Real Estate CRM — Client Product & Handover Guide",
      margin,
      pageH - 22
    );
    doc.text(`Page ${pageNum}`, pageW - margin, pageH - 22, { align: "right" });
  }

  function ensureSpace(pt: number) {
    if (y + pt > pageH - 44) {
      footer();
      doc.addPage();
      pageNum++;
      y = 42;
    }
  }

  // Cover banner
  doc.setFillColor(...C.indigo);
  doc.rect(0, 0, pageW, 126, "F");
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, 30, 48, 48, 10, 10, "F");
  doc.setFillColor(...C.indigo);
  doc.rect(margin + 13, 45, 9, 22, "F");
  doc.rect(margin + 25, 39, 10, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("PropFlow Real Estate CRM", margin + 62, 52);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  doc.text(
    "Complete Product Manual & Owner Handover Guide",
    margin + 62,
    74
  );
  doc.setFontSize(9);
  doc.text(
    "Easy-to-Understand Guide for Real Estate Builders, Brokers & Sales Teams",
    margin + 62,
    96
  );

  y = 148;

  for (const sec of CLIENT_SECTIONS) {
    ensureSpace(46);
    doc.setFillColor(...C.indigo);
    doc.roundedRect(margin, y, 22, 22, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(sec.num, margin + 11, y + 15, { align: "center" });

    doc.setTextColor(...C.slateDark);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.text(sec.title, margin + 30, y + 15.5);
    y += 30;

    if (sec.intro) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.8);
      doc.setTextColor(...C.slateMid);
      const lines = doc.splitTextToSize(sec.intro, contentW) as string[];
      ensureSpace(lines.length * 13.5 + 8);
      doc.text(lines, margin, y);
      y += lines.length * 13.5 + 8;
    }

    if (sec.bullets) {
      for (const b of sec.bullets) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.4);
        const descLines = doc.splitTextToSize(b.text, contentW - 16) as string[];
        ensureSpace(15 + descLines.length * 13 + 6);

        doc.setFillColor(...C.indigo);
        doc.circle(margin + 5, y - 3, 2.2, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(...C.slateDark);
        doc.text(b.title, margin + 15, y);
        y += 14;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.4);
        doc.setTextColor(...C.slateMid);
        doc.text(descLines, margin + 15, y);
        y += descLines.length * 13 + 6;
      }
      y += 4;
    }

    if (sec.table) {
      const colWidths = sec.table.colWidthsPct.map((p) => (contentW * p) / 100);
      ensureSpace(34);
      doc.setFillColor(...C.slateLight);
      doc.setDrawColor(...C.border);
      doc.rect(margin, y, contentW, 22, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...C.slateDark);
      let x = margin;
      sec.table.headers.forEach((h, idx) => {
        doc.text(h, x + 7, y + 14.5);
        x += colWidths[idx];
      });
      y += 22;

      for (const row of sec.table.rows) {
        const wrapped = row.map(
          (cell, idx) =>
            doc.splitTextToSize(cell, colWidths[idx] - 12) as string[]
        );
        const maxLines = Math.max(...wrapped.map((w) => w.length));
        const rowH = maxLines * 12.5 + 9;
        ensureSpace(rowH);

        doc.setDrawColor(...C.border);
        doc.rect(margin, y, contentW, rowH, "S");

        let rx = margin;
        wrapped.forEach((cellLines, idx) => {
          doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
          doc.setFontSize(8.8);
          doc.setTextColor(...(idx === 0 ? C.indigo : C.slateDark));
          doc.text(cellLines, rx + 7, y + 13);
          rx += colWidths[idx];
        });
        y += rowH;
      }
      y += 12;
    }

    if (sec.tip) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.3);
      const lines = doc.splitTextToSize(sec.tip.body, contentW - 24) as string[];
      const boxH = 26 + lines.length * 13 + 8;
      ensureSpace(boxH + 8);

      doc.setFillColor(...C.emeraldBg);
      doc.setDrawColor(...C.emerald);
      doc.roundedRect(margin, y, contentW, boxH, 7, 7, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...C.slateDark);
      doc.text(sec.tip.title, margin + 12, y + 18);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.3);
      doc.setTextColor(...C.slateMid);
      doc.text(lines, margin + 12, y + 34);
      y += boxH + 12;
    }
  }

  footer();
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const bytes = Buffer.from(doc.output("arraybuffer"));
  fs.writeFileSync(outPath, bytes);
  console.log(`Generated Client Guide PDF: ${outPath} (${bytes.length} bytes)`);
}

async function generateClientDocx(outPath: string) {
  const children: (Paragraph | Table)[] = [];

  children.push(
    new Paragraph({
      text: "PropFlow Real Estate CRM — Client Product & Handover Guide",
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.LEFT,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: "Easy-to-Understand Owner Manual, Daily Team Workflow & White-Label Setup Checklist",
          color: "475569",
          size: 21,
        }),
      ],
      spacing: { after: 300 },
    })
  );

  for (const sec of CLIENT_SECTIONS) {
    children.push(
      new Paragraph({
        text: `${sec.num}. ${sec.title}`,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 280, after: 120 },
      })
    );

    if (sec.intro) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: sec.intro, size: 21, color: "334155" })],
          spacing: { after: 160 },
        })
      );
    }

    if (sec.bullets) {
      for (const b of sec.bullets) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: `${b.title}: `,
                bold: true,
                size: 21,
                color: "0F172A",
              }),
              new TextRun({
                text: b.text,
                size: 20,
                color: "334155",
              }),
            ],
            spacing: { after: 110 },
          })
        );
      }
    }

    if (sec.table) {
      const headerRow = new TableRow({
        tableHeader: true,
        children: sec.table.headers.map(
          (h, idx) =>
            new TableCell({
              width: {
                size: sec.table!.colWidthsPct[idx],
                type: WidthType.PERCENTAGE,
              },
              shading: {
                type: ShadingType.SOLID,
                color: "EEF2FF",
                fill: "EEF2FF",
              },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: h,
                      bold: true,
                      size: 19,
                      color: "3730A3",
                    }),
                  ],
                }),
              ],
            })
        ),
      });

      const bodyRows = sec.table.rows.map(
        (row) =>
          new TableRow({
            children: row.map(
              (cell, idx) =>
                new TableCell({
                  width: {
                    size: sec.table!.colWidthsPct[idx],
                    type: WidthType.PERCENTAGE,
                  },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: cell,
                          bold: idx === 0,
                          size: 19,
                          color: idx === 0 ? "4338CA" : "1E293B",
                        }),
                      ],
                    }),
                  ],
                })
            ),
          })
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            insideHorizontal: {
              style: BorderStyle.SINGLE,
              size: 4,
              color: "E2E8F0",
            },
            insideVertical: {
              style: BorderStyle.SINGLE,
              size: 4,
              color: "E2E8F0",
            },
          },
          rows: [headerRow, ...bodyRows],
        })
      );
      children.push(new Paragraph({ text: "", spacing: { after: 120 } }));
    }

    if (sec.tip) {
      children.push(
        new Paragraph({
          shading: {
            type: ShadingType.SOLID,
            color: "ECFDF5",
            fill: "ECFDF5",
          },
          children: [
            new TextRun({
              text: `${sec.tip.title}\n`,
              bold: true,
              size: 21,
              color: "065F46",
            }),
            new TextRun({
              text: sec.tip.body,
              size: 19,
              color: "064E3B",
            }),
          ],
          spacing: { before: 120, after: 200 },
        })
      );
    }
  }

  const wordDoc = new Document({
    sections: [{ properties: {}, children }],
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const buf = await Packer.toBuffer(wordDoc);
  fs.writeFileSync(outPath, buf);
  console.log(`Generated Client Guide DOCX: ${outPath} (${buf.length} bytes)`);
}

async function main() {
  const docsDir = path.resolve(process.cwd(), "docs");
  generateClientPdf(
    path.join(docsDir, "PropFlow-CRM-Client-Handover-Guide.pdf")
  );
  await generateClientDocx(
    path.join(docsDir, "PropFlow-CRM-Client-Handover-Guide.docx")
  );
}

main().catch((err) => {
  console.error("Failed to generate client guide:", err);
  process.exit(1);
});
