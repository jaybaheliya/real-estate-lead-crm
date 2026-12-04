-- ============================================================================
-- PropFlow Real Estate Lead CRM - Initial Schema Migration
-- ============================================================================
-- Run this SQL in your Supabase SQL Editor or via Supabase CLI (`supabase db push`).

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. AGENTS
-- ----------------------------------------------------------------------------
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  role text not null default 'Sales Executive',
  email text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. LEADS
-- ----------------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  email text,
  source text not null default 'Manual' check (source in ('Meta', 'Excel', 'Manual', 'Walk-in')),
  campaign_name text,
  ad_name text,
  form_name text,
  project_interest text,
  budget_min bigint,
  budget_max bigint,
  bhk text,
  location_pref text,
  status text not null default 'new' check (status in ('new', 'contacted', 'site_visit', 'negotiation', 'won', 'lost')),
  assigned_to uuid references public.agents(id) on delete set null,
  next_followup_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_leads_status on public.leads(status);
create index if not exists idx_leads_source on public.leads(source);
create index if not exists idx_leads_assigned_to on public.leads(assigned_to);
create index if not exists idx_leads_created_at on public.leads(created_at desc);
create index if not exists idx_leads_next_followup_at on public.leads(next_followup_at);
create index if not exists idx_leads_campaign_name on public.leads(campaign_name);

-- ----------------------------------------------------------------------------
-- 3. ACTIVITIES
-- ----------------------------------------------------------------------------
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  type text not null check (type in ('call', 'whatsapp', 'note', 'status_change', 'visit')),
  content text not null,
  created_at timestamptz not null default now(),
  created_by text
);

create index if not exists idx_activities_lead_id_created_at on public.activities(lead_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. META ACCOUNTS
-- ----------------------------------------------------------------------------
create table if not exists public.meta_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  page_id text not null unique,
  ad_account_id text not null,
  access_token text not null, -- AES-256-GCM encrypted at application layer
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 5. META CAMPAIGN STATS
-- ----------------------------------------------------------------------------
create table if not exists public.meta_campaign_stats (
  id uuid primary key default gen_random_uuid(),
  meta_account_id uuid not null references public.meta_accounts(id) on delete cascade,
  campaign_id text not null,
  campaign_name text not null,
  spend numeric(12, 2) not null default 0,
  leads_count integer not null default 0,
  date date not null,
  unique (meta_account_id, campaign_id, date)
);

create index if not exists idx_meta_campaign_stats_date on public.meta_campaign_stats(date desc);
create index if not exists idx_meta_campaign_stats_account on public.meta_campaign_stats(meta_account_id);

-- ----------------------------------------------------------------------------
-- 6. WHATSAPP TEMPLATES
-- ----------------------------------------------------------------------------
create table if not exists public.whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text not null default 'Follow-up',
  message text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- UPDATED_AT TRIGGER FOR LEADS
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_leads_updated_at on public.leads;
create trigger trg_leads_updated_at
  before update on public.leads
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- SCHEMA & ROLE GRANTS (for Supabase API / PostgREST + sb_secret keys)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table public.agents to authenticated, service_role;
grant select, insert, update, delete on table public.leads to authenticated, service_role;
grant select, insert, update, delete on table public.activities to authenticated, service_role;
grant select, insert, update, delete on table public.meta_accounts to authenticated, service_role;
grant select, insert, update, delete on table public.meta_campaign_stats to authenticated, service_role;
grant select, insert, update, delete on table public.whatsapp_templates to authenticated, service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ----------------------------------------------------------------------------
alter table public.agents enable row level security;
alter table public.leads enable row level security;
alter table public.activities enable row level security;
alter table public.meta_accounts enable row level security;
alter table public.meta_campaign_stats enable row level security;
alter table public.whatsapp_templates enable row level security;

-- Authenticated CRM users can read/write CRM operational tables
drop policy if exists "Authenticated users can manage agents" on public.agents;
create policy "Authenticated users can manage agents"
  on public.agents
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can manage leads" on public.leads;
create policy "Authenticated users can manage leads"
  on public.leads
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can manage activities" on public.activities;
create policy "Authenticated users can manage activities"
  on public.activities
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can manage meta_accounts" on public.meta_accounts;
create policy "Authenticated users can manage meta_accounts"
  on public.meta_accounts
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can manage meta_campaign_stats" on public.meta_campaign_stats;
create policy "Authenticated users can manage meta_campaign_stats"
  on public.meta_campaign_stats
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can manage whatsapp_templates" on public.whatsapp_templates;
create policy "Authenticated users can manage whatsapp_templates"
  on public.whatsapp_templates
  for all
  to authenticated
  using (true)
  with check (true);

-- ----------------------------------------------------------------------------
-- SUPABASE REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'leads'
  ) then
    alter publication supabase_realtime add table public.leads;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'activities'
  ) then
    alter publication supabase_realtime add table public.activities;
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- DEFAULT WHATSAPP TEMPLATES
-- ----------------------------------------------------------------------------
insert into public.whatsapp_templates (name, category, message, is_default)
values
  (
    'First Introduction',
    'New Lead',
    'Hi {{name}}, thank you for enquiring about {{project}} ({{bhk}} in {{location}}). I am {{agent}} from PropFlow Realty. When is a good time for a quick 2-minute call today?',
    true
  ),
  (
    'Site Visit Invite',
    'Site Visit',
    'Hi {{name}}, would you like to schedule a private site visit for {{project}} this weekend? We have exclusive floor plans & pricing available for {{bhk}}. Reply with your preferred slot!',
    false
  ),
  (
    'Brochure & Floor Plan',
    'Follow-up',
    'Hello {{name}}, sharing the floor plans and payment schedule for {{project}} as discussed. Let me know if you have any questions or would like to visit the sample flat.',
    false
  ),
  (
    'Follow-up Reminder',
    'Follow-up',
    'Hi {{name}}, just checking in regarding your home search in {{location}}. Have you shortlisted any dates for a visit to {{project}}?',
    false
  )
on conflict (name) do nothing;
