-- Prevent authenticated clients from escalating role or subscription_tier.
-- Only the service role may change these columns (dashboard, trusted backend).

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
