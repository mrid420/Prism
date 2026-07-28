-- Track welcome emails so signup webhooks do not double-send.
--
-- Setup:
-- 1. Run this SQL in the Supabase SQL editor.
-- 2. Add to .env / Vercel:
--      WELCOME_EMAIL_WEBHOOK_SECRET=<long random secret>
--      WELCOME_FROM_EMAIL=Prism <hello@goprism.io>   (optional; falls back to CONTACT_FROM_EMAIL)
-- 3. Supabase Dashboard → Database → Webhooks → Create a new hook:
--      Table: public.profiles
--      Events: Insert
--      URL: https://YOUR_DOMAIN/api/auth/welcome
--      HTTP Headers: Authorization = Bearer <same WELCOME_EMAIL_WEBHOOK_SECRET>
-- 4. Profiles are created for both Google and email signups, so both get a welcome email.

alter table public.profiles
  add column if not exists welcome_email_sent_at timestamptz;
