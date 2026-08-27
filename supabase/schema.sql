-- Biohana Affiliate Sales Management
-- Run this in Supabase SQL Editor once.

create extension if not exists "pgcrypto";

-- Agencies / referrers
create table if not exists public.agencies (
  id uuid primary key default gen_random_uuid(),
  agency_name text not null,
  representative_name text not null,
  email text not null,
  referral_code text not null unique,
  status text not null default 'active' check (status in ('active', 'suspended')),
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agencies_status_idx on public.agencies (status);
create index if not exists agencies_referral_code_idx on public.agencies (referral_code);

-- Sales attributed to referral codes
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  order_number text not null,
  sale_date timestamptz not null default now(),
  agency_id uuid references public.agencies (id) on delete set null,
  referral_code text not null,
  product_name text not null default '',
  sale_amount numeric(12, 2) not null default 0,
  order_status text not null default 'completed'
    check (order_status in ('completed', 'pending', 'cancelled', 'refunded')),
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists sales_order_number_uidx on public.sales (order_number);
create index if not exists sales_sale_date_idx on public.sales (sale_date);
create index if not exists sales_referral_code_idx on public.sales (referral_code);
create index if not exists sales_agency_id_idx on public.sales (agency_id);
create index if not exists sales_order_status_idx on public.sales (order_status);

-- Admin allow-list (email must match Supabase Auth user)
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists agencies_set_updated_at on public.agencies;
create trigger agencies_set_updated_at
before update on public.agencies
for each row execute function public.set_updated_at();

-- Auto-generate BH0001-style codes when blank (app also generates; this is a DB helper)
create or replace function public.next_referral_code()
returns text
language plpgsql
as $$
declare
  n int;
  code text;
begin
  select coalesce(max(nullif(regexp_replace(referral_code, '\D', '', 'g'), '')::int), 0) + 1
  into n
  from public.agencies
  where referral_code ~ '^BH[0-9]+$';

  code := 'BH' || lpad(n::text, 4, '0');
  return code;
end;
$$;

-- RLS
alter table public.agencies enable row level security;
alter table public.sales enable row level security;
alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = auth.uid()
       or lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Admins full access
drop policy if exists agencies_admin_all on public.agencies;
create policy agencies_admin_all on public.agencies
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists sales_admin_all on public.sales;
create policy sales_admin_all on public.sales
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists admin_users_self_read on public.admin_users;
create policy admin_users_self_read on public.admin_users
  for select using (public.is_admin() or user_id = auth.uid());

-- Service role bypasses RLS for webhooks (use SUPABASE_SERVICE_ROLE_KEY server-side only)
