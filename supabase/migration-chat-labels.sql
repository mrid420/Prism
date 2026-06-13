-- Run this in the Supabase SQL editor to enable chat color labels in history.
-- Copy ALL of this file's contents into the SQL editor, then click Run.

alter table if exists public.conversations
  add column if not exists label_color text;
