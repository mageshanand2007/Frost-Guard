-- Fleet persistence.
-- fleet_vehicles, fleet_routes and fleet_positions already exist (core migration)
-- and are reused as-is. This migration adds only what is missing:
--   1. fleet_position_history: append-only movement trail per vehicle.
--   2. fleet_positions in the supabase_realtime publication so the Live Map
--      receives position updates without a refresh.
-- Same row shape and RLS model as the other entity tables, except history is
-- insert-only: nobody can update or delete a recorded position.

create table if not exists public.fleet_position_history (
  id         text primary key,            -- '<unitId>@<recordedAt ISO-8601>'
  status     text,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists fleet_position_history_unit_idx
  on public.fleet_position_history ((data->>'unitId'), (data->>'recordedAt'));

alter table public.fleet_position_history enable row level security;

drop policy if exists fleet_position_history_read on public.fleet_position_history;
create policy fleet_position_history_read on public.fleet_position_history
  for select to anon, authenticated using (true);

drop policy if exists fleet_position_history_insert on public.fleet_position_history;
create policy fleet_position_history_insert on public.fleet_position_history
  for insert to authenticated with check (true);

-- No update or delete policy: history rows are immutable for every role.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'fleet_positions'
  ) then
    alter publication supabase_realtime add table public.fleet_positions;
  end if;
end
$$;
