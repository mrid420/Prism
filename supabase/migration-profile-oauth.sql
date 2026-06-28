-- OAuth profile fields for Google (and other providers).
-- Run in the Supabase SQL editor after schema.sql.

alter table public.profiles
  add column if not exists full_name text,
  add column if not exists email text,
  add column if not exists avatar_url text,
  add column if not exists auth_provider text,
  add column if not exists last_login_at timestamptz;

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
    last_login_at
  )
  values (
    new.id,
    profile_username,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.email,
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'),
    coalesce(new.raw_app_meta_data->>'provider', 'email'),
    now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;
