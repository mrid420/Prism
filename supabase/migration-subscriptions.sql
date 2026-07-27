-- Subscription tiers, roles, usage tracking, and free-tier history limits.
-- Run this in the Supabase SQL editor.

alter table public.profiles
  add column if not exists subscription_tier text not null default 'free';

alter table public.profiles
  add column if not exists role text not null default 'user';

update public.profiles
set subscription_tier = 'free'
where subscription_tier is null or trim(subscription_tier) = '';

-- Admin role is not granted from application source. Set it with the service role:
--   update public.profiles set role = 'admin' where email = 'you@example.com';
-- Or list admin emails in the server-only ADMIN_EMAILS environment variable
-- (never VITE_ADMIN_EMAILS — that would expose admins in the client bundle).

create table if not exists public.user_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  period_start date not null,
  imports_count integer not null default 0 check (imports_count >= 0),
  searches_count integer not null default 0 check (searches_count >= 0),
  primary key (user_id, period_start)
);

alter table public.user_usage enable row level security;

create or replace function public.current_usage_period_start()
returns date
language sql
stable
as $$
  select date_trunc('month', timezone('utc', now()))::date;
$$;

create or replace function public.get_user_usage(
  p_user_id uuid,
  p_imports_limit integer,
  p_searches_limit integer
)
returns table(
  imports_count integer,
  imports_remaining integer,
  imports_limit_reached boolean,
  searches_count integer,
  searches_remaining integer,
  searches_limit_reached boolean,
  period_start date
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_period date := public.current_usage_period_start();
  v_imports integer := 0;
  v_searches integer := 0;
begin
  if p_user_id is null then
    return query select 0, p_imports_limit, false, 0, p_searches_limit, false, v_period;
    return;
  end if;

  insert into public.user_usage (user_id, period_start)
  values (p_user_id, v_period)
  on conflict (user_id, period_start) do nothing;

  select u.imports_count, u.searches_count
  into v_imports, v_searches
  from public.user_usage u
  where u.user_id = p_user_id
    and u.period_start = v_period;

  v_imports := coalesce(v_imports, 0);
  v_searches := coalesce(v_searches, 0);

  return query select
    v_imports,
    case when p_imports_limit is null then null else greatest(p_imports_limit - v_imports, 0) end,
    case when p_imports_limit is null then false else v_imports >= p_imports_limit end,
    v_searches,
    case when p_searches_limit is null then null else greatest(p_searches_limit - v_searches, 0) end,
    case when p_searches_limit is null then false else v_searches >= p_searches_limit end,
    v_period;
end;
$$;

create or replace function public.consume_user_import(
  p_user_id uuid,
  p_imports_limit integer,
  p_char_count integer,
  p_max_chars integer
)
returns table(
  allowed boolean,
  imports_count integer,
  imports_remaining integer,
  period_start date
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_period date := public.current_usage_period_start();
  v_imports integer;
begin
  if p_user_id is null then
    return query select false, 0, 0, v_period;
    return;
  end if;

  if p_max_chars is not null and coalesce(p_char_count, 0) > p_max_chars then
    return query select false, 0, 0, v_period;
    return;
  end if;

  insert into public.user_usage (user_id, period_start)
  values (p_user_id, v_period)
  on conflict (user_id, period_start) do nothing;

  select u.imports_count
  into v_imports
  from public.user_usage u
  where u.user_id = p_user_id
    and u.period_start = v_period
  for update;

  v_imports := coalesce(v_imports, 0);

  if p_imports_limit is not null and v_imports >= p_imports_limit then
    return query select false, v_imports, 0, v_period;
    return;
  end if;

  update public.user_usage
  set imports_count = v_imports + 1
  where user_id = p_user_id
    and user_usage.period_start = v_period;

  return query select
    true,
    v_imports + 1,
    case when p_imports_limit is null then null else greatest(p_imports_limit - (v_imports + 1), 0) end,
    v_period;
end;
$$;

create or replace function public.consume_user_search(
  p_user_id uuid,
  p_searches_limit integer
)
returns table(
  allowed boolean,
  searches_count integer,
  searches_remaining integer,
  period_start date
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_period date := public.current_usage_period_start();
  v_searches integer;
begin
  if p_user_id is null then
    return query select false, 0, 0, v_period;
    return;
  end if;

  insert into public.user_usage (user_id, period_start)
  values (p_user_id, v_period)
  on conflict (user_id, period_start) do nothing;

  select u.searches_count
  into v_searches
  from public.user_usage u
  where u.user_id = p_user_id
    and u.period_start = v_period
  for update;

  v_searches := coalesce(v_searches, 0);

  if p_searches_limit is not null and v_searches >= p_searches_limit then
    return query select false, v_searches, 0, v_period;
    return;
  end if;

  update public.user_usage
  set searches_count = v_searches + 1
  where user_id = p_user_id
    and user_usage.period_start = v_period;

  return query select
    true,
    v_searches + 1,
    case when p_searches_limit is null then null else greatest(p_searches_limit - (v_searches + 1), 0) end,
    v_period;
end;
$$;

revoke all on function public.get_user_usage(uuid, integer, integer) from public;
revoke all on function public.consume_user_import(uuid, integer, integer, integer) from public;
revoke all on function public.consume_user_search(uuid, integer) from public;

grant execute on function public.get_user_usage(uuid, integer, integer) to service_role;
grant execute on function public.consume_user_import(uuid, integer, integer, integer) to service_role;
grant execute on function public.consume_user_search(uuid, integer) to service_role;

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
