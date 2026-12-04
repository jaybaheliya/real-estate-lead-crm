# PropFlow CRM — Real Estate Lead & Meta Ads CRM

A production-ready, mobile-first Real Estate Lead CRM built with **Next.js 14 (App Router, TypeScript)**, **Tailwind CSS**, **shadcn/ui-style components**, **Recharts**, **dnd-kit**, and **Supabase (Postgres + Auth + Realtime)**. Designed for Indian real estate teams (Mumbai micro-markets, Lakhs/Crores budget formatting, `+91XXXXXXXXXX` phone normalization, and one-tap Call / WhatsApp outreach).

---

## Features

- **Supabase Auth + Row Level Security (RLS)**: Email/password login (`/login`), session-refresh middleware, and RLS enabled on every Postgres table.
- **Analytics Dashboard (`/dashboard`)**: KPI cards (Total Leads, Today's Leads, Site Visits, Deals Won, Conversion %), 14-day Leads/Day line chart, Campaign Leads & CPL bar chart, Source distribution donut chart, and an actionable "Follow-ups Due Today" list.
- **Leads Directory (`/leads`)**: Search across name/phone/project/location/campaign, multi-faceted filters (status, source, agent, campaign, date), bulk agent assignment, bulk status updates, CSV export, and responsive mobile lead cards.
- **Drag-and-Drop Pipeline (`/pipeline`)**: Kanban board across all 6 stages (`new`, `contacted`, `site_visit`, `negotiation`, `won`, `lost`) with `@dnd-kit` pointer + touch support, overdue badges, and automatic activity logging.
- **Lead Detail & Activity Timeline (`/leads/[id]`)**: Full activity timeline, log call/WhatsApp/visit/notes, follow-up scheduler with quick presets, one-click Call (`tel:`), and WhatsApp (`wa.me`) prefilled from customizable templates.
- **Excel / CSV Import (`/import`)**: Drag-and-drop `.xlsx`/`.csv` upload, downloadable sample `.xlsx`, smart column auto-mapping, live `+91XXXXXXXXXX` validation preview, duplicate detection (`Skip` or `Update` by phone), and import summary.
- **Meta Lead Ads & Marketing Insights (`/meta`)**:
  - Real-time webhook (`GET/POST /api/meta/webhook`) for instant `leadgen` capture with Graph API field mapping, phone upsert, and **Supabase Realtime** toast + chime alerts.
  - 30-day Marketing API insights sync (`POST /api/meta/sync`) tracking per-campaign Spend, Leads, and Cost Per Lead (CPL).
  - Page tokens are encrypted at rest with AES-256-GCM.
- **Team & Templates Settings (`/settings`)**: Manage sales agents and prefilled WhatsApp message templates (`{{name}}`, `{{project}}`, `{{bhk}}`, `{{location}}`, `{{agent}}`).

---

## Tech Stack

- **Framework**: Next.js 14.2 (App Router, TypeScript)
- **Styling & UI**: Tailwind CSS, `next-themes` dark/light mode, Lucide icons, Sonner toasts
- **Database, Auth & Realtime**: Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **Charts & Drag-and-Drop**: Recharts, `@dnd-kit/core`
- **Spreadsheets**: SheetJS (`xlsx`)

---

## 1. Local Setup

### Prerequisites
- Node.js 18+ (tested on Node 24)
- A [Supabase](https://supabase.com) project

### Install Dependencies
```bash
npm install
```

### Configure Environment Variables
Copy `.env.example` to `.env.local` (or update the generated `.env.local`) with your keys:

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

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key used by browser & SSR client |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used by `/api/meta/webhook`, `/api/meta/sync`, and `scripts/seed.ts` |
| `META_WEBHOOK_VERIFY_TOKEN` | Secret string you enter in the Meta App Webhook configuration |
| `META_APP_SECRET` | Meta App Secret for verifying `X-Hub-Signature-256` on webhook POSTs (optional locally, recommended in production) |
| `META_ENCRYPTION_KEY` | Passphrase used to derive an AES-256-GCM key for encrypting Meta Page tokens in `meta_accounts` |

### Run the SQL Migration
1. Open your Supabase Dashboard → **SQL Editor**.
2. Paste and execute [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql).
   - Creates `agents`, `leads`, `activities`, `meta_accounts`, `meta_campaign_stats`, and `whatsapp_templates`.
   - Enables Row Level Security (RLS) on all tables.
   - Adds `leads` and `activities` to the `supabase_realtime` publication.
   - Inserts 4 default WhatsApp templates.

### Seed 40 Demo Mumbai Leads
```bash
npm run seed
```
This populates 4 sales agents, 40 realistic Mumbai real estate leads (Worli, Bandra West, Powai, Juhu, Lower Parel, Thane West, etc.), activity logs, and 14 days of Meta campaign stats.

### Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000/login`, create an account (or sign in via Supabase Auth), and explore `/dashboard`.

### Run Tests & Build Checks
```bash
npm test
npm run typecheck
npm run lint
npm run build
```

---

## 2. Meta Lead Ads Integration Guide

### Step 1: Create a Meta Developer App
1. Go to [Meta for Developers](https://developers.facebook.com/) → **My Apps** → **Create App**.
2. Choose **Business** type and link your Meta Business Portfolio.
3. Under **Add products to your app**, add **Webhooks** and **Facebook Login for Business** (or Marketing API).
4. Copy your **App Secret** from **App Settings → Basic** into `META_APP_SECRET`.

### Step 2: Generate a Page Access Token & Permissions
In **Graph API Explorer** or via a Business **System User** (recommended for production so tokens never expire):
Grant these permissions:
- `leads_retrieval`
- `pages_manage_metadata`
- `pages_read_engagement`
- `ads_read` (required for `/api/meta/sync` campaign spend & insights)

Then open `/meta` in PropFlow CRM and enter:
- **Account Label** (e.g., `Mumbai Luxury Page`)
- **Facebook Page ID**
- **Ad Account ID** (e.g., `act_1234567890`)
- **Page / System User Access Token**

### Step 3: Configure Webhook & Subscribe Page to `leadgen`
1. Ensure your app is publicly reachable (deploy to Vercel, or use `ngrok http 3000` locally).
2. In Meta App Dashboard → **Webhooks** → select **Page** object → **Subscribe to this object**:
   - **Callback URL**: `https://your-domain.com/api/meta/webhook`
   - **Verify Token**: the exact value of `META_WEBHOOK_VERIFY_TOKEN` in `.env.local` / Vercel.
3. Subscribe to the **`leadgen`** webhook field.
4. Subscribe your Facebook Page to your Meta App via Graph API (`POST /{page-id}/subscribed_apps?subscribed_fields=leadgen&access_token={page-token}`).

### Step 4: Test with Meta's Lead Ads Testing Tool
1. Open the [Meta Lead Ads Testing Tool](https://developers.facebook.com/tools/lead-ads-testing/).
2. Select your connected **Page** and a **Lead Form** (make sure the form includes a valid Indian phone number like `+919820123456` if testing live).
3. Click **Create Lead** (or **Preview Form** → submit).
4. Meta sends a `POST` to `/api/meta/webhook`:
   - The webhook verifies `X-Hub-Signature-256`.
   - Fetches full lead details from Graph API `/{leadgen_id}`.
   - Normalizes the phone to `+91XXXXXXXXXX` and upserts into `leads`.
   - Inserts `"Lead received from Meta"` into `activities`.
   - Any open PropFlow CRM browser tab immediately receives the **Supabase Realtime** event and plays an alert chime + toast notification.

---

## 3. Deploy to Vercel

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the project in [Vercel](https://vercel.com/new).
3. Add all environment variables from `.env.example` in **Project Settings → Environment Variables**.
4. Set `NEXT_PUBLIC_APP_URL` to your `https://<your-app>.vercel.app` domain.
5. Deploy! Vercel automatically builds Next.js 14 App Router and exposes `/api/meta/webhook` over HTTPS.
