// Live database checks for fleet persistence.
// Usage: SMOKE_EMAIL=... SMOKE_PASSWORD=... npm run test:fleet-db
// Reads VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY from .env.local.
// Requires migrations 20261213000000, 20261213010000 and 20261216000000 to be applied.
//
// Checks: fleet tables readable; anonymous writes rejected by RLS; authenticated
// vehicle create/edit/delete; duplicate create rejected; route create, assign,
// start, complete; positions upsert; history insert-only; Realtime delivery on
// fleet_vehicles and fleet_positions; data read back from a fresh session.
// All rows created use the SMOKE-FLEET- prefix and are removed at the end.
// Position history rows are immutable by design and cannot be removed here.
import { readFileSync, existsSync } from 'node:fs';
import dns from 'node:dns';
import { createClient } from '@supabase/supabase-js';

dns.setDefaultResultOrder('ipv4first');

const env = {};
if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2];
  }
}
const url = process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY');
  process.exit(1);
}

const failures = [];
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures.push(msg);
};
const info = (msg) => console.log(`INFO  ${msg}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errText = (e) => (e ? `: ${e.message}${e.code ? ` [${e.code}]` : ''}` : '');

const isTransient = (e) =>
  /fetch failed|timed? ?out|ECONNRESET|ETIMEDOUT|UND_ERR|socket/i.test(
    `${e?.message ?? ''} ${e?.details ?? ''} ${e?.cause?.code ?? ''} ${e?.cause?.message ?? ''}`,
  );

// Retry idempotent calls on network failure only. Auth and RLS errors are never retried.
async function withRetry(fn, attempts = 3) {
  let result;
  for (let i = 1; i <= attempts; i++) {
    try {
      result = await fn();
    } catch (e) {
      if (!isTransient(e) || i === attempts) throw e;
      await sleep(1000 * i);
      continue;
    }
    if (!result?.error || !isTransient(result.error) || i === attempts) return result;
    await sleep(1000 * i);
  }
  return result;
}

const newClient = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const stamp = Date.now();
const vehicleId = `SMOKE-FLEET-V-${stamp}`;
const routeId = `RTE-SMOKE-FLEET-${stamp}`;
const unitId = `SMOKE-FLEET-U-${stamp}`;

const anon = newClient();

// A missing table is reported as a missing migration, never as a passing RLS check.
// (HEAD/count requests do not reliably report a missing table, so use a GET select.)
const missingTables = [];
const tableMissing = (error) => /Could not find the table/i.test(error?.message ?? '');

// 1. Tables exist and are readable.
for (const table of ['fleet_vehicles', 'fleet_routes', 'fleet_positions', 'fleet_position_history']) {
  const res = await withRetry(() => anon.from(table).select('id').limit(1));
  if (tableMissing(res.error)) missingTables.push(table);
  check(!res.error, `read ${table}${res.error ? `: ${res.error.message}` : ''}`);
}
if (missingTables.length > 0) {
  info(`missing tables: ${missingTables.join(', ')}. Apply supabase/migrations/20261216000000_fleet_persistence.sql, then re-run.`);
}

// 2. Anonymous writes are rejected.
const anonWrites = [
  ['fleet_vehicles', () => anon.from('fleet_vehicles').upsert({ id: 'SMOKE-ANON', status: 'Available', data: {} })],
  ['fleet_routes', () => anon.from('fleet_routes').upsert({ id: 'SMOKE-ANON', status: 'Unassigned', data: {} })],
  ['fleet_positions', () => anon.from('fleet_positions').upsert({ id: 'SMOKE-ANON', status: null, data: {} })],
  ['fleet_position_history', () => anon.from('fleet_position_history').insert({ id: 'SMOKE-ANON', status: null, data: {} })],
];
for (const [table, write] of anonWrites) {
  const res = await withRetry(write);
  if (tableMissing(res.error)) {
    check(false, `anon write to ${table} could not be tested: table is missing`);
  } else {
    check(Boolean(res.error), `anon write to ${table} is rejected by RLS`);
  }
}

// 3. Authenticated checks need a test account.
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
if (!email || !password) {
  check(false, 'set SMOKE_EMAIL and SMOKE_PASSWORD to run authenticated fleet checks');
} else {
  const session = newClient();
  const { error: loginErr } = await session.auth.signInWithPassword({ email, password });
  check(!loginErr, `password login${errText(loginErr)}`);

  if (!loginErr) {
    const vehicleRow = (status, callSign) => ({
      id: vehicleId,
      status,
      data: {
        id: vehicleId, callSign, type: 'Snowplow', status, bodyModel: 'Smoke model', year: 2026,
        plate: 'SMOKE', depot: 'Test depot', area: 'Downtown / Waterfront', operator: 'Smoke',
        assignedRouteId: null, saltCapacityT: 4, saltLoadPct: 100, fuelPct: 95, odometerKm: 0,
      },
    });

    try {
      // Vehicle create, read back, edit.
      const created = await withRetry(() => session.from('fleet_vehicles').insert(vehicleRow('Available', 'Smoke unit')));
      check(!created.error, `authenticated create vehicle${errText(created.error)}`);

      const dup = await withRetry(() => session.from('fleet_vehicles').insert(vehicleRow('Available', 'Duplicate')));
      check(Boolean(dup.error), 'duplicate vehicle insert is rejected (concurrent creates cannot overwrite)');

      const edited = await withRetry(() =>
        session.from('fleet_vehicles').upsert(vehicleRow('Maintenance', 'Smoke unit (edited)')),
      );
      check(!edited.error, `authenticated edit vehicle${errText(edited.error)}`);

      // Route create, assign, start, complete.
      const routeData = (status, assignedVehicleId, extra = {}) => ({
        id: routeId, code: `SMOKE-${stamp}`, name: 'Smoke route', corridorId: 'COR-GAR',
        area: 'Downtown / Waterfront', waypoints: [], totalKm: 10, completedKm: 0, status,
        assignedVehicleId, priority: 'Low', startedAtEst: null, closedAtEst: null, saltUsedT: 0, notes: '',
        ...extra,
      });
      const routeCreate = await withRetry(() =>
        session.from('fleet_routes').insert({ id: routeId, status: 'Unassigned', data: routeData('Unassigned', null) }),
      );
      check(!routeCreate.error, `authenticated create route${errText(routeCreate.error)}`);

      const assign = await withRetry(() =>
        session.from('fleet_routes').upsert({ id: routeId, status: 'Assigned', data: routeData('Assigned', vehicleId) }),
      );
      check(!assign.error, `authenticated assign route to unit${errText(assign.error)}`);

      const started = await withRetry(() =>
        session.from('fleet_routes').upsert({
          id: routeId, status: 'In Progress', data: routeData('In Progress', vehicleId, { startedAtEst: '12:00 EST' }),
        }),
      );
      check(!started.error, `authenticated start route${errText(started.error)}`);

      const completed = await withRetry(() =>
        session.from('fleet_routes').upsert({
          id: routeId, status: 'Completed', data: routeData('Completed', vehicleId, { completedKm: 10, closedAtEst: '13:00 EST' }),
        }),
      );
      check(!completed.error, `authenticated complete route${errText(completed.error)}`);

      // Position upsert and insert-only history.
      const recordedAt = new Date().toISOString();
      const position = await withRetry(() =>
        session.from('fleet_positions').upsert({
          id: unitId, status: null,
          data: {
            unitId, corridorId: 'COR-GAR', lat: 43.64, lng: -79.4, speedKmh: 34, headingDeg: 90,
            lastPingEst: '12:01 EST', provenance: { sourceKind: 'sample', sourceName: 'SIMULATED smoke', verifiedAt: null },
          },
        }),
      );
      check(!position.error, `authenticated upsert position${errText(position.error)}`);

      const historyId = `${unitId}@${recordedAt}`;
      const historyRow = { id: historyId, status: null, data: { id: historyId, unitId, recordedAt, lat: 43.64, lng: -79.4 } };
      const historyInsert = await withRetry(() => session.from('fleet_position_history').insert(historyRow));
      check(!historyInsert.error, `authenticated insert movement history${errText(historyInsert.error)}`);

      const historyUpdate = await withRetry(() =>
        session.from('fleet_position_history').update({ data: { tampered: true } }).eq('id', historyId).select('id'),
      );
      const historyStillOriginal = await withRetry(() =>
        session.from('fleet_position_history').select('data').eq('id', historyId).single(),
      );
      check(
        !historyStillOriginal.error && historyStillOriginal.data?.data?.unitId === unitId && !historyStillOriginal.data?.data?.tampered,
        `movement history cannot be updated${historyUpdate.error ? ` (rejected: ${historyUpdate.error.message})` : ''}`,
      );

      // Realtime: vehicle edits and position changes reach a subscriber.
      const received = [];
      const channel = session
        .channel(`smoke-fleet-${stamp}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'fleet_vehicles' }, (p) => {
          if ((p.new?.id ?? p.old?.id) === vehicleId) received.push(`vehicle:${p.eventType}`);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'fleet_positions' }, (p) => {
          if ((p.new?.id ?? p.old?.id) === unitId) received.push(`position:${p.eventType}`);
        });
      const status = await new Promise((resolve) => {
        const timer = setTimeout(() => resolve('TIMEOUT'), 30000);
        channel.subscribe((s) => {
          if (s === 'SUBSCRIBED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') {
            clearTimeout(timer);
            resolve(s);
          }
        });
      });
      check(status === 'SUBSCRIBED', `authenticated realtime subscription to fleet tables (${status})`);
      if (status === 'SUBSCRIBED') {
        await sleep(1500);
        await withRetry(() => session.from('fleet_vehicles').upsert(vehicleRow('Available', 'Smoke unit (realtime)')));
        await withRetry(() =>
          session.from('fleet_positions').upsert({
            id: unitId, status: null,
            data: { unitId, corridorId: 'COR-GAR', lat: 43.65, lng: -79.41, speedKmh: 30, headingDeg: 91, lastPingEst: '12:02 EST', provenance: { sourceKind: 'sample', sourceName: 'SIMULATED smoke', verifiedAt: null } },
          }),
        );
        const deadline = Date.now() + 10000;
        while (Date.now() < deadline && !(received.includes('vehicle:UPDATE') && received.some((e) => e.startsWith('position:')))) {
          await sleep(250);
        }
        check(received.includes('vehicle:UPDATE'), `realtime delivers vehicle UPDATE (events: ${received.join(', ') || 'none'})`);
        check(
          received.some((e) => e === 'position:UPDATE' || e === 'position:INSERT'),
          `realtime delivers position change (events: ${received.join(', ') || 'none'})`,
        );
      }
      await session.removeChannel(channel);

      // Persistence: a fresh session sees what was written.
      await session.auth.signOut();
      const fresh = newClient();
      const reLogin = await fresh.auth.signInWithPassword({ email, password });
      check(!reLogin.error, `second login for persistence check${errText(reLogin.error)}`);
      const vehicleBack = await withRetry(() => fresh.from('fleet_vehicles').select('data').eq('id', vehicleId).single());
      check(
        !vehicleBack.error && vehicleBack.data?.data?.callSign !== undefined && vehicleBack.data.data.status === 'Maintenance',
        `vehicle edit survives a new session${errText(vehicleBack.error)}`,
      );
      const routeBack = await withRetry(() => fresh.from('fleet_routes').select('status,data').eq('id', routeId).single());
      check(
        !routeBack.error && routeBack.data?.status === 'Completed' && routeBack.data?.data?.assignedVehicleId === vehicleId,
        `completed route and its unit survive a new session${errText(routeBack.error)}`,
      );
      await fresh.auth.signOut();
    } finally {
      // Remove this run's rows (history is immutable and stays).
      const cleanup = newClient();
      const { error: cleanupLoginErr } = await cleanup.auth.signInWithPassword({ email, password });
      if (cleanupLoginErr) {
        info(`cleanup skipped: ${cleanupLoginErr.message}. Remove SMOKE-FLEET-* rows manually.`);
      } else {
        const delVeh = await withRetry(() => cleanup.from('fleet_vehicles').delete().like('id', 'SMOKE-FLEET-%'));
        const delRte = await withRetry(() => cleanup.from('fleet_routes').delete().like('id', 'RTE-SMOKE-FLEET-%'));
        const delPos = await withRetry(() => cleanup.from('fleet_positions').delete().like('id', 'SMOKE-FLEET-%'));
        check(!delVeh.error && !delRte.error && !delPos.error, `cleanup of SMOKE-FLEET-* rows${errText(delVeh.error || delRte.error || delPos.error)}`);
        await cleanup.auth.signOut();
      }
    }

    // Writes after logout must be rejected.
    const afterLogout = await withRetry(() => session.from('fleet_vehicles').upsert(vehicleRow('Available', 'After logout')));
    check(Boolean(afterLogout.error), 'write after logout is rejected');
  }
}

console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll fleet checks passed.');
process.exit(failures.length ? 1 : 0);
