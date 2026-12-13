-- FrostGuard AI — core operational schema
-- Every entity table shares one shape:
--   id          stable business id (e.g. 'TOR-26-0419', 'PLW-104', 'COR-GAR')
--   status      optional filterable status (indexed for dashboards)
--   data        full application object (jsonb) mirroring the TypeScript types
--   updated_at  maintained by trigger
-- Security model:
--   * anon + authenticated may READ operational data (public dashboards)
--   * only authenticated sessions may WRITE (incidents, alerts, fleet, forecast)
--   * no table is writable by anon

create extension if not exists pgcrypto;

create or replace function public.fg_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Entity tables
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'weather_current',
    'forecast_points',
    'system_status',
    'incidents',
    'fleet_units',
    'rwis_sensors',
    'alerts',
    'fleet_vehicles',
    'fleet_routes',
    'corridors',
    'risk_zones',
    'critical_infrastructure',
    'warming_centres',
    'fleet_positions'
  ];
begin
  foreach t in array tables loop
    execute format($f$
      create table if not exists public.%1$I (
        id         text primary key,
        status     text,
        data       jsonb not null default '{}'::jsonb,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    $f$, t);

    execute format('create index if not exists %1$I on public.%2$I (status)',
      t || '_status_idx', t);

    execute format('drop trigger if exists %1$I on public.%2$I',
      t || '_touch', t);
    execute format(
      'create trigger %1$I before update on public.%2$I for each row execute function public.fg_touch_updated_at()',
      t || '_touch', t);

    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %1$I on public.%2$I',
      t || '_read', t);
    execute format(
      'create policy %1$I on public.%2$I for select to anon, authenticated using (true)',
      t || '_read', t);

    execute format('drop policy if exists %1$I on public.%2$I',
      t || '_write', t);
    execute format(
      'create policy %1$I on public.%2$I for all to authenticated using (true) with check (true)',
      t || '_write', t);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Realtime: tables the dashboard subscribes to live
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'weather_current', 'forecast_points', 'system_status', 'incidents',
    'fleet_units', 'rwis_sensors', 'alerts', 'fleet_vehicles', 'fleet_routes'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end
$$;
