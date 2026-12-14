// Live database smoke test for FrostGuard AI.
// Usage: SMOKE_EMAIL=... SMOKE_PASSWORD=... node scripts/supabase-smoke.mjs
// Reads VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY from .env.local.
// Checks: every table readable; anon writes rejected by RLS; password login,
// authenticated CRUD on incidents, logout; Realtime subscriptions on
// weather and incident tables. Requires the migrations and seed to be applied.
import { readFileSync, existsSync } from 'node:fs';
import dns from 'node:dns';
import { createClient } from '@supabase/supabase-js';

// Node's fetch tries IPv6 first; on networks with broken IPv6 routes that
// stalls for ~10-16s per request. Prefer IPv4 for these checks.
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

const TABLES = [
  'weather_current', 'forecast_points', 'system_status', 'incidents', 'fleet_units',
  'rwis_sensors', 'alerts', 'fleet_vehicles', 'fleet_routes', 'corridors', 'risk_zones',
  'critical_infrastructure', 'warming_centres', 'fleet_positions',
];

const anon = createClient(url, key, { auth: { persistSession: false } });
const failures = [];
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures.push(msg);
};

for (const table of TABLES) {
  const { count, error } = await anon.from(table).select('id', { count: 'exact', head: true });
  // alerts is an append-only log and is intentionally empty in the seed.
  const needsRows = table !== 'alerts';
  check(!error && (!needsRows || (count ?? 0) > 0), `read ${table} (${error ? error.message : `${count} rows`})`);
}

// RLS: an anonymous (unauthenticated) write must be rejected.
const denied = await anon.from('incidents').upsert({ id: 'SMOKE-ANON', status: 'Active', data: {} });
check(Boolean(denied.error), 'anon write to incidents is rejected by RLS');
for (const table of ['weather_current', 'weather_alerts']) {
  const r = await anon.from(table).upsert({ id: 'SMOKE-ANON', status: 'x', data: {} });
  check(Boolean(r.error), `anon write to ${table} is rejected by RLS`);
}

// Realtime helper: subscribe to a table and resolve with the channel status.
const subscribe = (client, table, onEvent) =>
  new Promise((resolve) => {
    const channel = client
      .channel(`smoke-${table}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => onEvent?.(payload))
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          resolve({ channel, status, err });
        }
      });
  });
const rtAnon = await subscribe(anon, 'weather_current');
check(rtAnon.status === 'SUBSCRIBED', `anon realtime subscription to weather_current (${rtAnon.status}${rtAnon.err ? `: ${rtAnon.err.message}` : ''})`);
await anon.removeChannel(rtAnon.channel);

// Authenticated checks: password login, CRUD as the signed-in user, logout.
// Credentials come from the environment only (never stored in the repo):
//   SMOKE_EMAIL=... SMOKE_PASSWORD=... node scripts/supabase-smoke.mjs
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
if (!email || !password) {
  check(false, 'set SMOKE_EMAIL and SMOKE_PASSWORD to run login/CRUD/logout checks');
} else {
  const session = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: loginErr } = await session.auth.signInWithPassword({ email, password });
  check(!loginErr, `password login${loginErr ? `: ${loginErr.message}` : ''}`);
  if (!loginErr) {
    const id = `SMOKE-${Date.now()}`;
    const payload = { id, title: 'smoke test', status: 'Active' };
    let insertSeen = null;
    const rt = await subscribe(session, 'incidents', (p) => {
      if (p.new?.id === id) insertSeen = p;
    });
    check(rt.status === 'SUBSCRIBED', `authenticated realtime subscription to incidents (${rt.status}${rt.err ? `: ${rt.err.message}` : ''})`);
    const ins = await session.from('incidents').upsert({ id, status: 'Active', data: payload });
    check(!ins.error, `authenticated create incident ${id}${ins.error ? `: ${ins.error.message}` : ''}`);
    const deadline = Date.now() + 10000;
    while (!insertSeen && Date.now() < deadline) await new Promise((r) => setTimeout(r, 250));
    check(Boolean(insertSeen), 'realtime delivers the INSERT event for the created incident (within 10s)');
    const read = await session.from('incidents').select('data').eq('id', id).single();
    check(!read.error && read.data?.data?.title === 'smoke test', 'authenticated read back of created incident');
    const upd = await session.from('incidents').update({ status: 'Contained', data: { ...payload, status: 'Contained' } }).eq('id', id);
    check(!upd.error, 'authenticated update incident status');
    const del = await session.from('incidents').delete().eq('id', id);
    check(!del.error, 'authenticated delete test incident');
    await session.removeChannel(rt.channel);

    const { error: outErr } = await session.auth.signOut();
    check(!outErr, 'logout');
    const after = await session.from('incidents').upsert({ id: 'SMOKE-AFTER-LOGOUT', status: 'Active', data: {} });
    check(Boolean(after.error), 'write after logout is rejected');
  }
}

console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll checks passed.');
process.exit(failures.length ? 1 : 0);
