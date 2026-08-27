-- Admins allowed to access /admin
-- Run in Supabase SQL Editor if needed

insert into public.admin_users (email, user_id)
values
  ('aj@gmail.com', '5fa58074-b884-4f82-851f-2cf6f5a19ba5'),
  ('opal@biohana2025.com', 'fdbfd2ec-6399-472e-9f00-bce1a3bf601a')
on conflict (email) do update
set user_id = excluded.user_id;
