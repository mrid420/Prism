-- Notion export settings and dedupe tracking for Prism notes.
-- Run this in the Supabase SQL editor after migration-notion-integration.sql.

create table if not exists public.user_notion_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  notion_workspace_id text not null,
  notion_database_id text,
  notion_database_parent_page_id text,
  notion_pages_parent_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, notion_workspace_id)
);

alter table public.user_notion_settings enable row level security;

grant select, insert, update, delete on public.user_notion_settings to authenticated;
grant all on public.user_notion_settings to service_role;

drop policy if exists "Notion settings are viewable by their owners" on public.user_notion_settings;
create policy "Notion settings are viewable by their owners"
  on public.user_notion_settings for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Notion settings are insertable by their owners" on public.user_notion_settings;
create policy "Notion settings are insertable by their owners"
  on public.user_notion_settings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Notion settings are updatable by their owners" on public.user_notion_settings;
create policy "Notion settings are updatable by their owners"
  on public.user_notion_settings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Notion settings are deletable by their owners" on public.user_notion_settings;
create policy "Notion settings are deletable by their owners"
  on public.user_notion_settings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists set_user_notion_settings_updated_at on public.user_notion_settings;
create trigger set_user_notion_settings_updated_at
  before update on public.user_notion_settings
  for each row
  execute function public.set_updated_at();

alter table if exists public.topic_cards
  add column if not exists notion_page_id text;

create index if not exists topic_cards_user_notion_page_idx
  on public.topic_cards (user_id, notion_page_id)
  where notion_page_id is not null;

-- The Notion export runs server-side with the service_role key, so it needs
-- table privileges on every table it reads/writes (RLS is bypassed by service_role,
-- but GRANTs are still required).
grant all on public.topic_cards to service_role;
grant all on public.note_cluster_snapshots to service_role;
