-- Run this in the Supabase SQL editor to enable starring and "most recently viewed" sorting.
-- Copy ALL of this file's contents into the SQL editor, then click Run.

alter table if exists public.conversations
  add column if not exists starred boolean not null default false;

alter table if exists public.conversations
  add column if not exists last_viewed_at timestamptz;
