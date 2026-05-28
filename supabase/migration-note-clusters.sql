-- Run this in the Supabase SQL editor to persist topic clusters across sessions.
-- Copy ALL of this file's contents into the SQL editor, then click Run.

create table if not exists public.note_cluster_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  clusters jsonb not null default '[]'::jsonb,
  generated_at timestamptz not null default now()
);

alter table public.note_cluster_snapshots enable row level security;

grant select, insert, update, delete on public.note_cluster_snapshots to authenticated;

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
