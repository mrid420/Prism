-- Run this in the Supabase SQL editor to enable soft-deleted chats with 10-day retention.
-- Copy ALL of this file's contents into the SQL editor, then click Run.

alter table if exists public.conversations
  add column if not exists deleted_at timestamptz;

create index if not exists conversations_user_deleted_at_idx
  on public.conversations (user_id, deleted_at desc)
  where deleted_at is not null;

create or replace function public.purge_expired_deleted_conversations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed_count integer;
begin
  delete from public.conversations
  where deleted_at is not null
    and deleted_at < now() - interval '10 days';

  get diagnostics removed_count = row_count;
  return removed_count;
end;
$$;

revoke all on function public.purge_expired_deleted_conversations() from public;
grant execute on function public.purge_expired_deleted_conversations() to authenticated;

-- Optional: schedule daily purge if pg_cron is enabled on your project.
-- select cron.schedule(
--   'purge-deleted-conversations',
--   '0 3 * * *',
--   $$ select public.purge_expired_deleted_conversations() $$
-- );
