-- ============================================================================
-- PropFlow Real Estate Lead CRM - Extension Migration (Modules 1-11)
-- ============================================================================
-- Run this SQL in your Supabase SQL Editor after 001_init.sql.

-- ----------------------------------------------------------------------------
-- 1. EXTEND LEADS TABLE (Website source, Lead Scoring, Last Contacted)
-- ----------------------------------------------------------------------------
alter table public.leads
  drop constraint if exists leads_source_check;

alter table public.leads
  add constraint leads_source_check
  check (source in ('Meta', 'Excel', 'Manual', 'Walk-in', 'Website'));

alter table public.leads
  add column if not exists score integer not null default 0,
  add column if not exists score_tier text not null default 'Cold' check (score_tier in ('Hot', 'Warm', 'Cold')),
  add column if not exists last_contacted_at timestamptz;

create index if not exists idx_leads_score on public.leads(score desc);

-- Ensure unique sales agents by normalized phone and email
create unique index if not exists idx_agents_phone_unique on public.agents(phone);
create unique index if not exists idx_agents_email_unique
  on public.agents(lower(email))
  where email is not null and length(trim(email)) > 0;

-- ----------------------------------------------------------------------------
-- 2. INVENTORY: PROJECTS, TOWERS, UNITS
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  location text not null,
  rera_number text,
  possession_date text,
  description text,
  amenities text[],
  created_at timestamptz not null default now()
);

create table if not exists public.towers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  total_floors integer not null default 20,
  created_at timestamptz not null default now(),
  unique (project_id, name)
);

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  tower_id uuid not null references public.towers(id) on delete cascade,
  unit_no text not null,
  floor integer not null,
  bhk text not null,
  carpet_area numeric(10, 2) not null,
  builtup_area numeric(10, 2),
  super_builtup_area numeric(10, 2),
  price bigint not null,
  facing text not null default 'East',
  status text not null default 'available' check (status in ('available', 'hold', 'sold')),
  notes text,
  created_at timestamptz not null default now(),
  unique (tower_id, unit_no)
);

create index if not exists idx_units_project_status on public.units(project_id, status);
create index if not exists idx_units_bhk_price on public.units(bhk, price);

-- ----------------------------------------------------------------------------
-- 3. SITE VISITS SCHEDULER
-- ----------------------------------------------------------------------------
create table if not exists public.site_visits (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  unit_id uuid references public.units(id) on delete set null,
  agent_id uuid references public.agents(id) on delete set null,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'done', 'no-show')),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_site_visits_scheduled_at on public.site_visits(scheduled_at);
create index if not exists idx_site_visits_lead_id on public.site_visits(lead_id);

-- ----------------------------------------------------------------------------
-- 4. COMMISSION & DEALS + PAYMENT MILESTONES
-- ----------------------------------------------------------------------------
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  agent_id uuid references public.agents(id) on delete set null,
  project_name text not null,
  final_price bigint not null,
  commission_pct numeric(5, 2) not null default 2.00,
  commission_amount bigint not null,
  notes text,
  closed_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.deal_milestones (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  name text not null check (name in ('token', 'booking', 'agreement', 'registration')),
  amount bigint not null,
  due_date date not null,
  is_received boolean not null default false,
  received_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_deals_lead_id on public.deals(lead_id);
create index if not exists idx_deals_agent_id on public.deals(agent_id);
create index if not exists idx_deal_milestones_deal_id on public.deal_milestones(deal_id);

-- ----------------------------------------------------------------------------
-- 5. DOCUMENT VAULT (METADATA + SUPABASE STORAGE BUCKET)
-- ----------------------------------------------------------------------------
create table if not exists public.lead_documents (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  title text not null,
  category text not null default 'KYC' check (category in ('KYC', 'Agreement', 'Receipt', 'Other')),
  file_path text not null,
  file_name text not null,
  mime_type text,
  file_size bigint,
  uploaded_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_lead_documents_lead_id on public.lead_documents(lead_id, created_at desc);

-- Create private Storage bucket for lead documents
insert into storage.buckets (id, name, public)
values ('lead-documents', 'lead-documents', false)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 6. GRANTS & ROW LEVEL SECURITY ON ALL SCHEMAS & TABLES
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant usage on schema storage to authenticated, service_role;

grant select, insert, update, delete on table public.agents to authenticated, service_role;
grant select, insert, update, delete on table public.leads to authenticated, service_role;
grant select, insert, update, delete on table public.activities to authenticated, service_role;
grant select, insert, update, delete on table public.meta_accounts to authenticated, service_role;
grant select, insert, update, delete on table public.meta_campaign_stats to authenticated, service_role;
grant select, insert, update, delete on table public.whatsapp_templates to authenticated, service_role;

grant select, insert, update, delete on table public.projects to authenticated, service_role;
grant select on table public.projects to anon; -- Public enquiry landing pages read project info

grant select, insert, update, delete on table public.towers to authenticated, service_role;
grant select on table public.towers to anon;

grant select, insert, update, delete on table public.units to authenticated, service_role;
grant select on table public.units to anon;

grant select, insert, update, delete on table public.site_visits to authenticated, service_role;
grant select, insert, update, delete on table public.deals to authenticated, service_role;
grant select, insert, update, delete on table public.deal_milestones to authenticated, service_role;
grant select, insert, update, delete on table public.lead_documents to authenticated, service_role;

grant all on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;

alter table public.projects enable row level security;
alter table public.towers enable row level security;
alter table public.units enable row level security;
alter table public.site_visits enable row level security;
alter table public.deals enable row level security;
alter table public.deal_milestones enable row level security;
alter table public.lead_documents enable row level security;

-- Authenticated full access policies
drop policy if exists "Authenticated users can manage projects" on public.projects;
create policy "Authenticated users can manage projects"
  on public.projects for all to authenticated using (true) with check (true);

drop policy if exists "Public can view projects for enquiry pages" on public.projects;
create policy "Public can view projects for enquiry pages"
  on public.projects for select to anon using (true);

drop policy if exists "Authenticated users can manage towers" on public.towers;
create policy "Authenticated users can manage towers"
  on public.towers for all to authenticated using (true) with check (true);

drop policy if exists "Public can view towers for enquiry pages" on public.towers;
create policy "Public can view towers for enquiry pages"
  on public.towers for select to anon using (true);

drop policy if exists "Authenticated users can manage units" on public.units;
create policy "Authenticated users can manage units"
  on public.units for all to authenticated using (true) with check (true);

drop policy if exists "Public can view units for enquiry pages" on public.units;
create policy "Public can view units for enquiry pages"
  on public.units for select to anon using (true);

drop policy if exists "Authenticated users can manage site_visits" on public.site_visits;
create policy "Authenticated users can manage site_visits"
  on public.site_visits for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated users can manage deals" on public.deals;
create policy "Authenticated users can manage deals"
  on public.deals for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated users can manage deal_milestones" on public.deal_milestones;
create policy "Authenticated users can manage deal_milestones"
  on public.deal_milestones for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated users can manage lead_documents" on public.lead_documents;
create policy "Authenticated users can manage lead_documents"
  on public.lead_documents for all to authenticated using (true) with check (true);

-- Storage object policies for lead-documents bucket
drop policy if exists "Authenticated users can upload lead documents" on storage.objects;
create policy "Authenticated users can upload lead documents"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'lead-documents');

drop policy if exists "Authenticated users can read lead documents" on storage.objects;
create policy "Authenticated users can read lead documents"
  on storage.objects for select to authenticated
  using (bucket_id = 'lead-documents');

drop policy if exists "Authenticated users can update lead documents" on storage.objects;
create policy "Authenticated users can update lead documents"
  on storage.objects for update to authenticated
  using (bucket_id = 'lead-documents')
  with check (bucket_id = 'lead-documents');

drop policy if exists "Authenticated users can delete lead documents" on storage.objects;
create policy "Authenticated users can delete lead documents"
  on storage.objects for delete to authenticated
  using (bucket_id = 'lead-documents');
