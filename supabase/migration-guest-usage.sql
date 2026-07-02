-- Run this in the Supabase SQL editor to enable guest split usage tracking.
-- Copy ALL of this file's contents into the SQL editor, then click Run.

create table if not exists public.guest_device_usage (
  device_fingerprint text primary key,
  use_count integer not null default 0 check (use_count >= 0),
  first_used_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

alter table public.guest_device_usage enable row level security;

create or replace function public.get_guest_split_usage(
  p_fingerprint text,
  p_limit integer default 3
)
returns table(use_count integer, remaining integer, limit_reached boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  if p_fingerprint is null or length(trim(p_fingerprint)) = 0 then
    return query select 0, p_limit, false;
    return;
  end if;

  select u.use_count
  into v_count
  from public.guest_device_usage u
  where u.device_fingerprint = p_fingerprint;

  v_count := coalesce(v_count, 0);

  return query select
    v_count,
    greatest(p_limit - v_count, 0),
    v_count >= p_limit;
end;
$$;

create or replace function public.consume_guest_split(
  p_fingerprint text,
  p_limit integer default 3
)
returns table(allowed boolean, use_count integer, remaining integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_fingerprint is null or length(trim(p_fingerprint)) = 0 then
    return query select false, 0, 0;
    return;
  end if;

  insert into public.guest_device_usage (device_fingerprint, use_count, first_used_at, last_used_at)
  values (p_fingerprint, 0, now(), now())
  on conflict (device_fingerprint) do nothing;

  select u.use_count
  into v_count
  from public.guest_device_usage u
  where u.device_fingerprint = p_fingerprint
  for update;

  if v_count >= p_limit then
    return query select false, v_count, 0;
    return;
  end if;

  update public.guest_device_usage
  set
    use_count = v_count + 1,
    last_used_at = now()
  where device_fingerprint = p_fingerprint;

  return query select true, v_count + 1, greatest(p_limit - (v_count + 1), 0);
end;
$$;

revoke all on function public.get_guest_split_usage(text, integer) from public;
revoke all on function public.consume_guest_split(text, integer) from public;

grant execute on function public.get_guest_split_usage(text, integer) to service_role;
grant execute on function public.consume_guest_split(text, integer) to service_role;
