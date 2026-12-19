-- Live Map realtime.
-- The Live Map draws corridors, risk zones, critical infrastructure and warming
-- centres from Supabase and must update when operators change them. Those tables
-- already have RLS read policies (anon + authenticated) from the core migration;
-- this only adds them to the supabase_realtime publication so changes are pushed.
-- fleet_positions was added by 20261216000000_fleet_persistence.

do $$
declare
  t text;
begin
  foreach t in array array[
    'corridors', 'risk_zones', 'critical_infrastructure', 'warming_centres'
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
