-- Weather alerts issued for Toronto (WeatherAPI forecast.json `alerts`).
-- Same shape and RLS model as the other entity tables.
create table if not exists public.weather_alerts (
  id         text primary key,
  status     text,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists weather_alerts_status_idx on public.weather_alerts (status);
drop trigger if exists weather_alerts_touch on public.weather_alerts;
create trigger weather_alerts_touch before update on public.weather_alerts
  for each row execute function public.fg_touch_updated_at();
alter table public.weather_alerts enable row level security;
drop policy if exists weather_alerts_read on public.weather_alerts;
create policy weather_alerts_read on public.weather_alerts for select to anon, authenticated using (true);
drop policy if exists weather_alerts_write on public.weather_alerts;
create policy weather_alerts_write on public.weather_alerts for all to authenticated using (true) with check (true);
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'weather_alerts') then
    alter publication supabase_realtime add table public.weather_alerts;
  end if;
end
$$;
