-- Welcome email on signup (Google + email).
-- Skips the Dashboard Webhooks UI, which needs schema "supabase_functions".
--
-- Before running:
-- 1. Deploy /api/auth/welcome and set WELCOME_EMAIL_WEBHOOK_SECRET in Vercel.
-- 2. Replace YOUR_PRODUCTION_URL and YOUR_WEBHOOK_SECRET below.
-- 3. Also run migration-welcome-email.sql (welcome_email_sent_at column).

create extension if not exists pg_net with schema extensions;

create or replace function public.notify_welcome_email()
returns trigger
language plpgsql
security definer
set search_path = public, net, extensions
as $$
begin
  perform net.http_post(
    url := 'YOUR_PRODUCTION_URL/api/auth/welcome',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer YOUR_WEBHOOK_SECRET'
    ),
    body := jsonb_build_object(
      'type', 'INSERT',
      'table', tg_table_name,
      'schema', tg_table_schema,
      'record', to_jsonb(new),
      'old_record', null
    ),
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;

drop trigger if exists send_welcome_email_after_profile_insert on public.profiles;

create trigger send_welcome_email_after_profile_insert
  after insert on public.profiles
  for each row
  execute function public.notify_welcome_email();

revoke all on function public.notify_welcome_email() from public;
revoke all on function public.notify_welcome_email() from anon;
revoke all on function public.notify_welcome_email() from authenticated;
