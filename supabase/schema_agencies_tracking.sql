-- Optional per-agency BASE product URL (duplicate listing per agency, no coupon).
-- Run in Supabase SQL Editor once.

alter table public.agencies
  add column if not exists base_item_url text;

comment on column public.agencies.base_item_url is
  'Optional BASE item URL for this agency; sync matches order line item id.';
