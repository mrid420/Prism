-- Run this in the Supabase SQL editor to persist split/detail settings on topic cards.
-- Copy ALL of this file's contents into the SQL editor, then click Run.

alter table if exists public.topic_cards
  add column if not exists detail_level integer;

alter table if exists public.topic_cards
  add column if not exists split_mode text;
