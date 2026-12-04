# PropFlow CRM — Real Estate Lead, Inventory & Meta Ads Suite

A production-ready, mobile-first Real Estate CRM built with **Next.js 14 (App Router, TypeScript)**, **Tailwind CSS**, **shadcn/ui-style components**, **Recharts**, **jsPDF**, **dnd-kit**, **SheetJS (`xlsx`)**, and **Supabase (Postgres + Auth + Realtime + Storage)**. Tailored for Indian real estate teams (Mumbai micro-markets, Lakhs/Crores formatting, `+91XXXXXXXXXX` phone normalization, Maharashtra Stamp Duty/GST defaults, and WhatsApp outreach).

---

## Core & Extended Modules

1. **Today's Digest & Alerts (`/today`)**: Follow-ups due today & overdue, red **"No contact in 48h"** alerts, Hot leads, and new Meta leads since yesterday.
2. **Analytics Dashboard (`/dashboard`)**: KPI cards, 14-day Leads/Day line chart, Campaign Leads & CPL bar chart, Source donut chart, and due follow-ups.
3. **Leads Directory (`/leads`) & Detail (`/leads/[id]`)**: Search, multi-faceted filters, bulk assign/status/delete, CSV & `.xlsx` Excel export, activity timeline, one-click Call (`tel:`) & WhatsApp templates, **Matching Inventory Units**, **EMI & Cost Sheet side drawer**, **Lead Score (0–100 Hot/Warm/Cold)**, and **Document Vault**.
4. **Kanban Pipeline (`/pipeline`)**: Drag-and-drop across all 6 stages (`new`, `contacted`, `site_visit`, `negotiation`, `won`, `lost`), Hot/Warm/Cold + 48h badges, and automatic **Won → Create Deal** prompt.
5. **Financial Calculators (`/tools`)**:
   - **EMI Calculator** (Recharts pie chart + yearly amortization table)
   - **Loan Eligibility** (income, existing EMIs, FOIR, 80% LTV property price)
   - **Stamp Duty + Registration + GST** (Maharashtra defaults, editable rates)
   - **Cost Sheet Generator** (carpet area, floor rise, parking, PLC, taxes → **Export Branded PDF Quotation**)
   - **Area Converter** (carpet / built-up / super built-up, sq ft ↔ sq m)
   - **Rent vs Buy + ROI** (rental yield + 5/10-year net worth projection chart)
   - **Prepayment Calculator** (interest saved & months reduced)
   - All calculators include a one-click **"Share on WhatsApp"** button.
6. **Inventory Stacking Grid (`/inventory` & `/inventory/[id]`)**: Projects, Towers, and colour-coded Units (`available` / `hold` / `sold`), plus automatic **Matching Units** on `/leads/[id]`.
7. **Site Visit Scheduler (`/visits`)**: Week/Month calendar view, assign agent & unit, mark `scheduled` / `done` / `no-show`, WhatsApp Confirmation & Reminder links.
8. **Deals & Commissions (`/deals`)**: Track closed property sales, brokerage %, and 4 payment milestones (`token`, `booking`, `agreement`, `registration`) with Received vs Pending totals.
9. **Meta Lead Ads & ROI Dashboard (`/meta`)**:
   - Real-time webhook (`GET/POST /api/meta/webhook`) + Supabase Realtime toast & audio chime.
   - 30-day Marketing API sync (`POST /api/meta/sync`) with **Spend, Leads, CPL, Site Visits, Bookings, Cost Per Visit, Cost Per Booking**, and Best/Worst campaign highlights.
10. **Agent Leaderboard (`/leaderboard`)**: Weekly & monthly rankings by calls, site visits, deals won, closed revenue, and commission.
11. **Public Project Enquiry (`/enquiry/[project-slug]`)**: Branded public capture page with `+91` phone validation, hidden honeypot field, and IP rate limiting (`POST /api/enquiry`), saving leads with `source: 'Website'`.
12. **Document Vault**: Private KYC, payment receipts, and agreement uploads per lead via Supabase Storage (`lead-documents` bucket) with signed-URL preview & download.
13. **Excel Import (`/import`) & Full CRM Export**: `.xlsx`/`.csv` column mapper + multi-sheet `.xlsx` export on `/leads`, `/meta`, and `/settings`.
14. **Polish**: Dark mode, **English / Hindi (`EN / हिं`)** UI toggle, installable **PWA** (`manifest.webmanifest` + `sw.js`), **Command Palette (`Ctrl+K`)**, and keyboard shortcuts (`?` for help).

---

## 1. Local Setup

### Install Dependencies
```bash
npm install
```

### Environment Variables (`.env.local`)
Copy `.env.example` to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Meta Lead Ads Integration
META_WEBHOOK_VERIFY_TOKEN=propflow_meta_verify_secret
META_APP_SECRET=your-meta-app-secret
META_ENCRYPTION_KEY=replace-with-a-32-plus-char-random-secret

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Run SQL Migrations in Supabase
Open your Supabase Dashboard → **SQL Editor** and run in order:
1. [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql) — Core CRM tables (`agents`, `leads`, `activities`, `meta_accounts`, `meta_campaign_stats`, `whatsapp_templates`), RLS, Realtime, and role grants.
2. [`supabase/migrations/002_crm_extensions.sql`](./supabase/migrations/002_crm_extensions.sql) — Lead scoring columns, `projects`, `towers`, `units`, `site_visits`, `deals`, `deal_milestones`, `lead_documents`, private `lead-documents` Storage bucket, and RLS/grants.

### Seed Demo Data
```bash
npm run seed
```
Seeds 4 Mumbai sales agents, 40 Mumbai real estate leads (with recalculated Hot/Warm/Cold scores), 90+ activities, 4 Mumbai projects, 8 towers, **60 inventory units**, **12 site visits**, **5 closed deals with milestones**, and 14 days of Meta campaign stats.

### Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000/login`. Public enquiry pages are live at `/enquiry/lodha-park`, `/enquiry/hiranandani-gardens`, `/enquiry/oberoi-esquire`, and `/enquiry/raymond-ten-x`.

---

## 2. Keyboard Shortcuts
- `Ctrl + K` (or `Cmd + K`): Open Command Palette to search leads or jump to any page
- `N`: Quick Add New Lead
- `?`: View all shortcuts
- `G` then `T / D / L / P / I / V / C / K / B / M / S`: Jump to Today, Dashboard, Leads, Pipeline, Inventory, Visits, Deals, Calculators (`/tools`), Leaderboard, Meta, or Settings

---

## 3. Verification Commands
```bash
npm test
npm run typecheck
npm run lint
npm run build
```

---

## 4. Meta Lead Ads & Vercel Deployment
1. In [Meta for Developers](https://developers.facebook.com/), create a Business App, add **Webhooks** (Page → `leadgen`), set Callback URL to `https://your-domain.vercel.app/api/meta/webhook` and Verify Token to `META_WEBHOOK_VERIFY_TOKEN`.
2. Connect your Page ID, Ad Account ID, and long-lived Page/System User token (`leads_retrieval`, `pages_manage_metadata`, `ads_read`) under `/meta`.
3. Test lead ingestion using the [Meta Lead Ads Testing Tool](https://developers.facebook.com/tools/lead-ads-testing/).
4. Deploy to [Vercel](https://vercel.com/new) with all `.env.local` keys configured in Project Environment Variables.
