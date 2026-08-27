-- BASE OAuth tokens + click tracking fallback
-- Run in Supabase SQL Editor after schema.sql

create table if not exists public.base_tokens (
  id uuid primary key default gen_random_uuid(),
  shop_label text not null default 'default',
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  raw_payload jsonb,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create unique index if not exists base_tokens_shop_label_uidx
  on public.base_tokens (shop_label);

-- Optional: purchase button clicks when order cannot carry ?ref=
create table if not exists public.referral_clicks (
  id uuid primary key default gen_random_uuid(),
  referral_code text not null,
  clicked_at timestamptz not null default now(),
  landing_path text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists referral_clicks_code_idx on public.referral_clicks (referral_code);
create index if not exists referral_clicks_clicked_at_idx on public.referral_clicks (clicked_at);

alter table public.base_tokens enable row level security;
alter table public.referral_clicks enable row level security;

drop policy if exists base_tokens_admin_all on public.base_tokens;
create policy base_tokens_admin_all on public.base_tokens
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists referral_clicks_admin_all on public.referral_clicks;
create policy referral_clicks_admin_all on public.referral_clicks
  for all using (public.is_admin()) with check (public.is_admin());

-- Allow anonymous insert for click tracking from LP (via service role preferred)
-- Service role bypasses RLS for server routes.
