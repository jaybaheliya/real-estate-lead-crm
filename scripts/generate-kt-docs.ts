/**
 * Generates comprehensive Knowledge Transfer (KT) documentation in BOTH:
 *  1. PDF  -> docs/PropFlow-CRM-KT-Document.pdf
 *  2. Word -> docs/PropFlow-CRM-KT-Document.docx
 *
 * Usage: npm run docs:kt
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

interface KtSection {
  num: string;
  title: string;
  intro?: string;
  bullets?: { heading: string; detail: string }[];
  table?: {
    headers: string[];
    rows: string[][];
    colWidthsPct: number[];
  };
  callout?: { title: string; body: string };
}

const KT_SECTIONS: KtSection[] = [
  {
    num: "1",
    title: "Project Overview & Technology Stack",
    intro:
      "PropFlow CRM is a mobile-first, multi-module Real Estate Lead, Inventory, and Meta Ads Management platform built for Indian property teams. It handles lead ingestion (Meta Lead Ads, Excel/CSV, Website forms, Manual, Walk-in), automated lead scoring, agent activity tracking, inventory stacking, site visit scheduling, deal & commission milestones, and 7 financial calculators.",
    table: {
      headers: ["Layer", "Technology / Package", "Role in Project"],
      colWidthsPct: [24, 34, 42],
      rows: [
        ["Framework", "Next.js 14.2 (App Router, TypeScript)", "SSR/Dynamic CRM pages, Route Handlers, Middleware"],
        ["Styling & UI", "Tailwind CSS + shadcn-style UI + Lucide", "Responsive mobile-first UI, dark mode, Portal dialogs"],
        ["Database & Auth", "Supabase (Postgres, Auth, Realtime, Storage)", "13 relational tables with RLS, live lead alerts, private document bucket"],
        ["Charts & DnD", "Recharts + @dnd-kit/core", "Dashboard/ROI/Calculator charts & Kanban drag-and-drop"],
        ["Files & PDF", "SheetJS (xlsx) + jsPDF", "Excel/CSV import/export & branded PDF Cost Sheet / KT docs"],
        ["Telemetry", "@vercel/speed-insights", "Real-user Core Web Vitals on Vercel deployments"],
      ],
    },
  },
  {
    num: "2",
    title: "Application Routing & Folder Structure",
    intro:
      "Routes are split between authenticated CRM routes inside src/app/(crm)/ (wrapped by AppShell with sidebar, mobile bottom nav, EN/HI toggle, Ctrl+K Command Palette, and Supabase Realtime listener) and public routes.",
    table: {
      headers: ["Route / File", "Access", "Responsibility"],
      colWidthsPct: [28, 18, 54],
      rows: [
        ["/login", "Public", "Supabase email/password sign-in and sign-up"],
        ["/enquiry/[project-slug]", "Public", "Branded project lead-capture landing page (honeypot + rate limit)"],
        ["/today", "Authenticated", "Daily digest: due/overdue follow-ups, 48h no-contact alerts, Hot leads, new Meta leads"],
        ["/dashboard", "Authenticated", "KPIs, 14-day line chart, campaign CPL bar chart, source pie, Best Performing Agents"],
        ["/leads & /leads/[id]", "Authenticated", "Search, filter, paginate (10/20/50), bulk actions, timeline, Matching Units, Cost Drawer, Vault"],
        ["/pipeline", "Authenticated", "6-stage Kanban board with drag-and-drop and Won -> Create Deal prompt"],
        ["/inventory & /inventory/[id]", "Authenticated", "Project/Tower/Floor stacking grid (Available/Hold/Sold) & matching buyer list"],
        ["/visits", "Authenticated", "Week/Month calendar for site visits with WhatsApp Confirm & Remind links"],
        ["/deals", "Authenticated", "Closed deals, brokerage % calculation, 4 payment milestones (Pending vs Received)"],
        ["/tools", "Authenticated", "7 client-side calculators with Recharts & WhatsApp sharing + PDF quotation"],
        ["/agents & /leaderboard", "Authenticated", "Unique agent creation, live activity tracking feed, and weekly/monthly rankings"],
        ["/import & /meta & /settings", "Authenticated", "Excel/CSV wizard, Meta Lead Ads webhook/sync/ROI, templates & 5-sheet Excel backup"],
      ],
    },
  },
  {
    num: "3",
    title: "Backend API Routes & Core Libraries",
    intro:
      "Server-side operations run in Next.js Route Handlers under src/app/api/, while pure business logic lives in src/lib/ (covered by 30 automated unit tests).",
    bullets: [
      {
        heading: "GET / POST /api/meta/webhook (src/app/api/meta/webhook/route.ts)",
        detail:
          "GET handles hub.challenge verification using META_WEBHOOK_VERIFY_TOKEN. POST validates optional X-Hub-Signature-256 via META_APP_SECRET, decrypts the Page token, fetches leadgen field_data from Graph API v21.0, normalizes phone to +91XXXXXXXXXX, upserts into leads, and logs 'Lead received from Meta' so Supabase Realtime triggers toast + chime.",
      },
      {
        heading: "POST /api/meta/sync & /api/meta/accounts",
        detail:
          "/api/meta/accounts encrypts Page tokens with AES-256-GCM (src/lib/crypto.ts) before storing in meta_accounts and returns masked tokens to the UI. /api/meta/sync pulls last_30d daily campaign spend & lead actions into meta_campaign_stats.",
      },
      {
        heading: "POST /api/agents (src/app/api/agents/route.ts)",
        detail:
          "POST and PATCH enforce unique normalized +91 mobile numbers and case-insensitive unique emails on public.agents, returning 409 Conflict on duplicates.",
      },
      {
        heading: "POST /api/leads/import & GET /api/export",
        detail:
          "/api/leads/import validates Indian phones and supports skip/update deduplication. /api/export streams single-sheet Leads .xlsx or 5-sheet Full CRM .xlsx workbooks.",
      },
      {
        heading: "POST /api/enquiry (src/app/api/enquiry/route.ts)",
        detail:
          "Public capture endpoint using createAdminClient(). Drops bots via hidden website_url honeypot, enforces 5 req / 10 min per IP, validates +91 mobile, upserts lead with source='Website', and recalculates lead score.",
      },
    ],
  },
  {
    num: "4",
    title: "Database Schema, Grants, RLS & Storage",
    intro:
      "Migrations live in supabase/migrations/001_init.sql and 002_crm_extensions.sql. Row Level Security (RLS) is enabled on all 13 public tables, paired with explicit role grants for authenticated, service_role, and selective anon read access.",
    table: {
      headers: ["Table / Bucket", "Key Columns & Constraints", "Access / RLS Policy"],
      colWidthsPct: [24, 46, 30],
      rows: [
        ["agents", "id, name, phone (unique), email (unique), role, is_active", "Authenticated full access; service_role"],
        ["leads", "id, name, phone (unique +91), source, status, score, score_tier, assigned_to", "Authenticated full access; Realtime enabled"],
        ["activities", "id, lead_id (cascade), type, content, created_by, created_at", "Authenticated full access; Realtime enabled"],
        ["projects / towers / units", "slug (unique), (project_id, name), (tower_id, unit_no), status", "Authenticated manage; anon SELECT for /enquiry"],
        ["site_visits", "id, lead_id, project_id, unit_id, agent_id, scheduled_at, status", "Authenticated full access"],
        ["deals / deal_milestones", "final_price, commission_pct, commission_amount; token/booking/agreement/reg", "Authenticated full access"],
        ["lead_documents", "id, lead_id, title, category, file_path, mime_type, file_size", "Authenticated full access"],
        ["meta_accounts & stats", "page_id (unique), AES-256-GCM access_token; (account, campaign, date)", "Authenticated & service_role"],
        ["Storage: lead-documents", "Private bucket for KYC, Agreements & Receipts", "Authenticated INSERT/SELECT/UPDATE/DELETE"],
      ],
    },
  },
  {
    num: "5",
    title: "Key Business Rules & Scoring Logic",
    bullets: [
      {
        heading: "Indian Phone Normalization (src/lib/phone.ts)",
        detail:
          "Strips spaces/dashes/prefixes (0, 91, +91), validates 10 digits starting with 6-9, and standardizes to +91XXXXXXXXXX across Manual entry, Excel import, Meta webhook, Website enquiry, and Agent creation.",
      },
      {
        heading: "Lead Scoring 0-100 (src/lib/lead-scoring.ts)",
        detail:
          "Hot (>=70), Warm (40-69), Cold (<40). Weighted sum: Inventory Budget+BHK Match (0-25), First Contact Speed (0-20), Site Visits Done/Scheduled (0-25), Source Quality (0-15), and Recency (0-15). Recalculated on activities, visits, and stage changes.",
      },
      {
        heading: "48-Hour No-Contact Alert & Overdue Follow-ups",
        detail:
          "Active leads (not Won/Lost) whose last_contacted_at (or created_at if untouched) is older than 48 hours display a red 'No contact in 48h' badge and appear on /today.",
      },
      {
        heading: "Middleware & Portal Dialog Architecture",
        detail:
          "src/middleware.ts refreshes Supabase SSR cookies and skips _next/*, _vercel/*, images, /login, /enquiry/*, /api/enquiry, /api/meta/webhook, and /api/health. Dialog & Calculator Drawer use React createPortal(..., document.body) so backdrop-blur on sidebars never clips modals.",
      },
    ],
  },
  {
    num: "6",
    title: "Environment Variables, Seed, Verification & Deployment",
    intro:
      "Follow this handover checklist when onboarding a new developer, resetting demo data, or deploying to Vercel.",
    table: {
      headers: ["Item", "Value / Command", "Notes"],
      colWidthsPct: [28, 34, 38],
      rows: [
        ["NEXT_PUBLIC_SUPABASE_URL", "https://<project-ref>.supabase.co", "Base project URL ONLY (do NOT append /rest/v1/)"],
        ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "sb_publishable_... / anon JWT", "Public browser + SSR key (RLS enforced)"],
        ["SUPABASE_SERVICE_ROLE_KEY", "sb_secret_... / service_role JWT", "Server-only key for webhook, enquiry, sync & seed"],
        ["META_WEBHOOK_VERIFY_TOKEN", "propflow_meta_verify_secret", "Matches Verify Token in Meta App Webhooks"],
        ["META_APP_SECRET & ENCRYPTION_KEY", "Random 32+ char secret", "HMAC verification & AES-256-GCM token encryption"],
        ["SQL Migrations", "001_init.sql then 002_crm_extensions.sql", "Run in Supabase SQL Editor; reload PostgREST schema if needed"],
        ["Demo Seed", "npm run seed", "Seeds 4 agents, 40 leads, 4 projects, 60 units, 12 visits, 5 deals"],
        ["Quality Checks", "npm test && npm run typecheck && npm run lint && npm run build", "30 unit tests, strict TS, Next ESLint & 26-route build"],
        ["Docs Generation", "npm run docs:pdf && npm run docs:kt", "Regenerates User Guide PDF + KT PDF & Word (.docx)"],
      ],
    },
    callout: {
      title: "Common Troubleshooting Notes",
      body: "1) If Supabase returns 'permission denied for table ...' (42501), ensure the GRANT statements at the bottom of 002_crm_extensions.sql were executed.\n2) If Supabase returns 'Invalid path specified in request URL', remove any trailing /rest/v1/ from NEXT_PUBLIC_SUPABASE_URL in .env.local.\n3) Ensure .env.local stays untracked via .gitignore before pushing to GitHub.",
    },
  },
];

function generateKtPdf(outPath: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentW = pageW - margin * 2;
  let y = 0;
  let pageNum = 1;

  const COLORS = {
    indigo: [79, 70, 229] as [number, number, number],
    indigoLight: [238, 242, 255] as [number, number, number],
    slateDark: [15, 23, 42] as [number, number, number],
    slateMid: [71, 85, 105] as [number, number, number],
    slateLight: [248, 250, 252] as [number, number, number],
    border: [226, 232, 240] as [number, number, number],
    amberBg: [255, 251, 235] as [number, number, number],
    amberBorder: [245, 158, 11] as [number, number, number],
  };

  function drawFooter() {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.slateMid);
    doc.text(
      "PropFlow Real Estate CRM — Technical & Functional Knowledge Transfer (KT)",
      margin,
      pageH - 22
    );
    doc.text(`Page ${pageNum}`, pageW - margin, pageH - 22, {
      align: "right",
    });
  }

  function ensureSpace(needed: number) {
    if (y + needed > pageH - 44) {
      drawFooter();
      doc.addPage();
      pageNum++;
      y = 42;
    }
  }

  // Cover banner
  doc.setFillColor(...COLORS.indigo);
  doc.rect(0, 0, pageW, 116, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("PropFlow CRM — Knowledge Transfer (KT)", margin, 48);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(
    "Architecture, Database Schema, APIs, Security, Workflows & Deployment Handover",
    margin,
    72
  );
  doc.setFontSize(9);
  doc.text(
    `Generated: ${new Date().toISOString().slice(0, 10)}  |  Next.js 14 • TypeScript • Supabase • Tailwind • Vercel`,
    margin,
    94
  );

  y = 140;

  for (const sec of KT_SECTIONS) {
    ensureSpace(46);
    doc.setFillColor(...COLORS.indigo);
    doc.roundedRect(margin, y, 22, 22, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(sec.num, margin + 11, y + 15, { align: "center" });

    doc.setTextColor(...COLORS.slateDark);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.text(sec.title, margin + 30, y + 15.5);
    y += 30;

    if (sec.intro) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.8);
      doc.setTextColor(...COLORS.slateMid);
      const lines = doc.splitTextToSize(sec.intro, contentW) as string[];
      ensureSpace(lines.length * 13.5 + 8);
      doc.text(lines, margin, y);
      y += lines.length * 13.5 + 8;
    }

    if (sec.bullets) {
      for (const b of sec.bullets) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.3);
        const descLines = doc.splitTextToSize(b.detail, contentW - 16) as string[];
        ensureSpace(15 + descLines.length * 12.8 + 6);

        doc.setFillColor(...COLORS.indigo);
        doc.circle(margin + 5, y - 3, 2.2, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.8);
        doc.setTextColor(...COLORS.slateDark);
        doc.text(b.heading, margin + 15, y);
        y += 13.5;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.3);
        doc.setTextColor(...COLORS.slateMid);
        doc.text(descLines, margin + 15, y);
        y += descLines.length * 12.8 + 6;
      }
      y += 4;
    }

    if (sec.table) {
      const colWidths = sec.table.colWidthsPct.map((p) => (contentW * p) / 100);
      ensureSpace(34);
      doc.setFillColor(...COLORS.slateLight);
      doc.setDrawColor(...COLORS.border);
      doc.rect(margin, y, contentW, 22, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.slateDark);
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

        doc.setDrawColor(...COLORS.border);
        doc.rect(margin, y, contentW, rowH, "S");

        let rx = margin;
        wrapped.forEach((cellLines, idx) => {
          doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
          doc.setFontSize(8.8);
          doc.setTextColor(
            ...(idx === 0 ? COLORS.indigo : COLORS.slateDark)
          );
          doc.text(cellLines, rx + 7, y + 13);
          rx += colWidths[idx];
        });
        y += rowH;
      }
      y += 12;
    }

    if (sec.callout) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2);
      const lines = doc.splitTextToSize(sec.callout.body, contentW - 24) as string[];
      const boxH = 26 + lines.length * 13 + 8;
      ensureSpace(boxH + 8);

      doc.setFillColor(...COLORS.amberBg);
      doc.setDrawColor(...COLORS.amberBorder);
      doc.roundedRect(margin, y, contentW, boxH, 7, 7, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.8);
      doc.setTextColor(...COLORS.slateDark);
      doc.text(sec.callout.title, margin + 12, y + 18);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2);
      doc.setTextColor(...COLORS.slateMid);
      doc.text(lines, margin + 12, y + 33);
      y += boxH + 12;
    }
  }

  drawFooter();
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const bytes = Buffer.from(doc.output("arraybuffer"));
  fs.writeFileSync(outPath, bytes);
  console.log(`Generated KT PDF: ${outPath} (${bytes.length} bytes)`);
}

async function generateKtDocx(outPath: string) {
  const children: (Paragraph | Table)[] = [];

  // Title Block
  children.push(
    new Paragraph({
      text: "PropFlow Real Estate CRM — Knowledge Transfer (KT) Document",
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.LEFT,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Architecture, Database Schema, APIs, Security, Workflows & Deployment Handover  |  Generated: ${new Date()
            .toISOString()
            .slice(0, 10)}`,
          color: "475569",
          size: 20,
        }),
      ],
      spacing: { after: 300 },
    })
  );

  for (const sec of KT_SECTIONS) {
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
                text: `${b.heading}: `,
                bold: true,
                size: 21,
                color: "0F172A",
              }),
              new TextRun({
                text: b.detail,
                size: 20,
                color: "334155",
              }),
            ],
            spacing: { after: 100 },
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

    if (sec.callout) {
      children.push(
        new Paragraph({
          shading: {
            type: ShadingType.SOLID,
            color: "FFFBEB",
            fill: "FFFBEB",
          },
          children: [
            new TextRun({
              text: `${sec.callout.title}\n`,
              bold: true,
              size: 21,
              color: "92400E",
            }),
            new TextRun({
              text: sec.callout.body,
              size: 19,
              color: "78350F",
            }),
          ],
          spacing: { before: 120, after: 200 },
        })
      );
    }
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const buf = await Packer.toBuffer(wordDoc);
  fs.writeFileSync(outPath, buf);
  console.log(`Generated KT DOCX: ${outPath} (${buf.length} bytes)`);
}

async function main() {
  const docsDir = path.resolve(process.cwd(), "docs");
  generateKtPdf(path.join(docsDir, "PropFlow-CRM-KT-Document.pdf"));
  await generateKtDocx(path.join(docsDir, "PropFlow-CRM-KT-Document.docx"));
}

main().catch((err) => {
  console.error("Failed to generate KT docs:", err);
  process.exit(1);
});
