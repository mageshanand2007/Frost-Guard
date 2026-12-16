-- Operational alerts: lifecycle, duplicate prevention and server-side transition rules.
-- Reuses public.alerts from the core migration (no new table). The lifecycle status
-- lives in the status column and is mirrored into data->>'status' by trigger.
--
-- Lifecycle: Open -> Acknowledged -> Resolved (Open -> Resolved is also allowed).
-- Alerts are an audit record: authenticated users may insert and update, nobody may delete.

-- 1. Backfill rows created before statuses existed.
update public.alerts
  set status = 'Open',
      data = jsonb_set(coalesce(data, '{}'::jsonb), '{status}', '"Open"')
  where status is null;

-- 2. Only the three lifecycle statuses are valid.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'alerts_status_valid') then
    alter table public.alerts
      add constraint alerts_status_valid check (status in ('Open', 'Acknowledged', 'Resolved'));
  end if;
end
$$;

-- 3. Duplicate prevention: at most one live (Open or Acknowledged) alert per dedupe key.
--    The client checks first for a friendly message; this index is the race-safe guarantee.
create unique index if not exists alerts_open_dedupe_uidx
  on public.alerts ((data->>'dedupeKey'))
  where status in ('Open', 'Acknowledged') and data->>'dedupeKey' is not null;

-- 4. Lifecycle guard: default status, mirror into data, reject illegal transitions.
create or replace function public.fg_alert_lifecycle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is null then
    new.status := 'Open';
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if not (
      (old.status = 'Open' and new.status in ('Acknowledged', 'Resolved'))
      or (old.status = 'Acknowledged' and new.status = 'Resolved')
    ) then
      raise exception 'invalid alert transition % -> %', old.status, new.status
        using errcode = 'check_violation';
    end if;
  end if;

  new.data := jsonb_set(coalesce(new.data, '{}'::jsonb), '{status}', to_jsonb(new.status));
  return new;
end;
$$;

drop trigger if exists alerts_lifecycle on public.alerts;
create trigger alerts_lifecycle
  before insert or update on public.alerts
  for each row execute function public.fg_alert_lifecycle();

-- 5. RLS: replace the blanket write policy with insert and update only (no delete).
drop policy if exists alerts_write on public.alerts;
drop policy if exists alerts_insert on public.alerts;
create policy alerts_insert on public.alerts
  for insert to authenticated with check (true);
drop policy if exists alerts_update on public.alerts;
create policy alerts_update on public.alerts
  for update to authenticated using (true) with check (true);
