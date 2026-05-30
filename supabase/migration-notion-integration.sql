-- Notion OAuth token storage for Prism exports.
-- Run in the Supabase SQL editor after schema.sql.

create table if not exists public.user_integrations (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  access_token text not null,
  workspace_id text,
  workspace_name text,
  bot_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.user_integrations enable row level security;

grant all on public.user_integrations to service_role;

-- Tokens are read/written only by the server using the service role key.
-- No client-facing policies are required.

drop trigger if exists set_user_integrations_updated_at on public.user_integrations;
create trigger set_user_integrations_updated_at
  before update on public.user_integrations
  for each row
  execute function public.set_updated_at();
