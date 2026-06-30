-- Google Docs OAuth settings and dedupe tracking for Prism notes.
-- Run this in the Supabase SQL editor after migration-notion-integration.sql.

alter table if exists public.user_integrations
  add column if not exists refresh_token text,
  add column if not exists token_expires_at timestamptz;

create table if not exists public.user_google_docs_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  google_document_id text not null,
  google_document_url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_google_docs_settings enable row level security;

grant select, insert, update, delete on public.user_google_docs_settings to authenticated;
grant all on public.user_google_docs_settings to service_role;

drop policy if exists "Google Docs settings are viewable by their owners" on public.user_google_docs_settings;
create policy "Google Docs settings are viewable by their owners"
  on public.user_google_docs_settings for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Google Docs settings are insertable by their owners" on public.user_google_docs_settings;
create policy "Google Docs settings are insertable by their owners"
  on public.user_google_docs_settings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Google Docs settings are updatable by their owners" on public.user_google_docs_settings;
create policy "Google Docs settings are updatable by their owners"
  on public.user_google_docs_settings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Google Docs settings are deletable by their owners" on public.user_google_docs_settings;
create policy "Google Docs settings are deletable by their owners"
  on public.user_google_docs_settings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists set_user_google_docs_settings_updated_at on public.user_google_docs_settings;
create trigger set_user_google_docs_settings_updated_at
  before update on public.user_google_docs_settings
  for each row
  execute function public.set_updated_at();

alter table if exists public.topic_cards
  add column if not exists exported_to_google_docs boolean not null default false;

create index if not exists topic_cards_user_google_docs_exported_idx
  on public.topic_cards (user_id, exported_to_google_docs)
  where exported_to_google_docs = true;

-- Google Docs export runs server-side with the service_role key.
grant all on public.topic_cards to service_role;
