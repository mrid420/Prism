-- Supabase setup for Prism password auth, usernames, and per-user chat history.
-- Run this in the Supabase SQL editor for the project configured in .env.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text,
  email text,
  avatar_url text,
  auth_provider text,
  last_login_at timestamptz,
  subscription_tier text not null default 'free',
  role text not null default 'user',
  welcome_email_sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table if exists public.profiles
  add column if not exists welcome_email_sent_at timestamptz;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  source_type text not null default 'paste',
  source_url text,
  transcript text not null,
  starred boolean not null default false,
  last_viewed_at timestamptz,
  label_color text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table if exists public.conversations
  add column if not exists starred boolean not null default false;

alter table if exists public.conversations
  add column if not exists last_viewed_at timestamptz;

alter table if exists public.conversations
  add column if not exists label_color text;

alter table if exists public.conversations
  add column if not exists deleted_at timestamptz;

create index if not exists conversations_user_deleted_at_idx
  on public.conversations (user_id, deleted_at desc)
  where deleted_at is not null;

create table if not exists public.topic_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  title text not null,
  content text not null,
  source text not null default '',
  color_index integer not null default 0,
  position integer not null default 0,
  notion_page_id text,
  created_at timestamptz not null default now()
);

alter table if exists public.topic_cards
  add column if not exists conversation_id uuid references public.conversations(id) on delete cascade;

alter table if exists public.topic_cards
  add column if not exists detail_level integer;

alter table if exists public.topic_cards
  add column if not exists split_mode text;

alter table if exists public.topic_cards
  add column if not exists notion_page_id text;

create index if not exists topic_cards_user_notion_page_idx
  on public.topic_cards (user_id, notion_page_id)
  where notion_page_id is not null;

create index if not exists conversations_user_created_idx
  on public.conversations (user_id, created_at desc);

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

create index if not exists topic_cards_conversation_position_idx
  on public.topic_cards (conversation_id, position);

create table if not exists public.note_cluster_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  clusters jsonb not null default '[]'::jsonb,
  generated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.topic_cards enable row level security;
alter table public.note_cluster_snapshots enable row level security;
alter table public.user_notion_settings enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.topic_cards to authenticated;
grant select, insert, update, delete on public.note_cluster_snapshots to authenticated;
grant select, insert, update, delete on public.user_notion_settings to authenticated;
grant all on public.profiles to service_role;
grant all on public.conversations to service_role;
grant all on public.topic_cards to service_role;
grant all on public.note_cluster_snapshots to service_role;
grant all on public.user_notion_settings to service_role;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_conversations_updated_at on public.conversations;
create trigger set_conversations_updated_at
  before update on public.conversations
  for each row
  execute function public.set_updated_at();

drop trigger if exists set_user_notion_settings_updated_at on public.user_notion_settings;
create trigger set_user_notion_settings_updated_at
  before update on public.user_notion_settings
  for each row
  execute function public.set_updated_at();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  profile_username text;
begin
  profile_username := coalesce(
    nullif(new.raw_user_meta_data->>'username', ''),
    nullif(split_part(new.email, '@', 1), ''),
    'user'
  );

  while exists (select 1 from public.profiles where username = profile_username) loop
    profile_username := profile_username || floor(random() * 10000)::text;
  end loop;

  insert into public.profiles (
    id,
    username,
    full_name,
    email,
    avatar_url,
    auth_provider,
    last_login_at,
    subscription_tier,
    role
  )
  values (
    new.id,
    profile_username,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.email,
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'),
    coalesce(new.raw_app_meta_data->>'provider', 'email'),
    now(),
    'free',
    'user'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
  after insert on auth.users
  for each row
  execute function public.create_profile_for_new_user();

drop policy if exists "Profiles are viewable by their owners" on public.profiles;
create policy "Profiles are viewable by their owners"
  on public.profiles for select
  using (id = auth.uid());

drop policy if exists "Profiles are insertable by their owners" on public.profiles;
create policy "Profiles are insertable by their owners"
  on public.profiles for insert
  with check (id = auth.uid());

drop policy if exists "Profiles are updatable by their owners" on public.profiles;
create policy "Profiles are updatable by their owners"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- Block client escalation of role / subscription_tier (service_role may still change them).
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'user';
    new.subscription_tier := 'free';
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.role := old.role;
    new.subscription_tier := old.subscription_tier;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profile_privileges on public.profiles;
create trigger protect_profile_privileges
  before insert or update on public.profiles
  for each row
  execute function public.protect_profile_privileges();

drop policy if exists "Conversations are viewable by their owners" on public.conversations;
create policy "Conversations are viewable by their owners"
  on public.conversations for select
  using (
    user_id = auth.uid()
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and (
          p.role = 'admin'
          or p.subscription_tier <> 'free'
          or public.conversations.created_at >= now() - interval '7 days'
        )
    )
  );

drop policy if exists "Conversations are insertable by their owners" on public.conversations;
create policy "Conversations are insertable by their owners"
  on public.conversations for insert
  with check (user_id = auth.uid());

drop policy if exists "Conversations are updatable by their owners" on public.conversations;
create policy "Conversations are updatable by their owners"
  on public.conversations for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Conversations are deletable by their owners" on public.conversations;
create policy "Conversations are deletable by their owners"
  on public.conversations for delete
  using (user_id = auth.uid());

drop policy if exists "Topic cards are viewable by their owners" on public.topic_cards;
create policy "Topic cards are viewable by their owners"
  on public.topic_cards for select
  using (user_id = auth.uid());

drop policy if exists "Topic cards are insertable by their owners" on public.topic_cards;
create policy "Topic cards are insertable by their owners"
  on public.topic_cards for insert
  with check (user_id = auth.uid());

drop policy if exists "Topic cards are updatable by their owners" on public.topic_cards;
create policy "Topic cards are updatable by their owners"
  on public.topic_cards for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Topic cards are deletable by their owners" on public.topic_cards;
create policy "Topic cards are deletable by their owners"
  on public.topic_cards for delete
  using (user_id = auth.uid());

drop policy if exists "Cluster snapshots are viewable by their owners" on public.note_cluster_snapshots;
create policy "Cluster snapshots are viewable by their owners"
  on public.note_cluster_snapshots for select
  using (user_id = auth.uid());

drop policy if exists "Cluster snapshots are insertable by their owners" on public.note_cluster_snapshots;
create policy "Cluster snapshots are insertable by their owners"
  on public.note_cluster_snapshots for insert
  with check (user_id = auth.uid());

drop policy if exists "Cluster snapshots are updatable by their owners" on public.note_cluster_snapshots;
create policy "Cluster snapshots are updatable by their owners"
  on public.note_cluster_snapshots for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Cluster snapshots are deletable by their owners" on public.note_cluster_snapshots;
create policy "Cluster snapshots are deletable by their owners"
  on public.note_cluster_snapshots for delete
  using (user_id = auth.uid());

drop policy if exists "Notion settings are viewable by their owners" on public.user_notion_settings;
create policy "Notion settings are viewable by their owners"
  on public.user_notion_settings for select
  using (user_id = auth.uid());

drop policy if exists "Notion settings are insertable by their owners" on public.user_notion_settings;
create policy "Notion settings are insertable by their owners"
  on public.user_notion_settings for insert
  with check (user_id = auth.uid());

drop policy if exists "Notion settings are updatable by their owners" on public.user_notion_settings;
create policy "Notion settings are updatable by their owners"
  on public.user_notion_settings for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Notion settings are deletable by their owners" on public.user_notion_settings;
create policy "Notion settings are deletable by their owners"
  on public.user_notion_settings for delete
  using (user_id = auth.uid());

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
