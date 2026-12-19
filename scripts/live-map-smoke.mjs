// Live database checks for the Live Map (read-only with the publishable key).
// Usage: npm run test:live-map-db
// Reads VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY from .env.local.
// Requires migrations 20261213000000 (core), 20261216100000 (alerts) and
// 20261219000000_live_map_realtime.sql (publication for the map tables).
//
// Checks: each table the Live Map reads is reachable and has rows; anonymous
// writes are rejected by RLS; Realtime channels for those tables reach SUBSCRIBED.
// It never signs in and never writes data.
import { readFileSync, existsSync } from 'node:fs';
import dns from 'node:dns';
import { createClient } from '@supabase/supabase-js';

// Node's fetch tries IPv6 first; on networks with broken IPv6 routes that stalls.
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

const MAP_TABLES = [
  'corridors',
  'risk_zones',
  'critical_infrastructure',
  'warming_centres',
  'incidents',
  'fleet_positions',
  'fleet_vehicles',
  'fleet_routes',
];

const failures = [];
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures.push(msg);
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isTransient = (e) =>
  /fetch failed|timed? ?out|ECONNRESET|ETIMEDOUT|UND_ERR|socket/i.test(
    `${e?.message ?? ''} ${e?.cause?.code ?? ''} ${e?.cause?.message ?? ''}`,
  );

// Retry only network-level failures; RLS and auth errors must not be retried.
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

const anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// 1. Reads: every map table is reachable and has rows (seed data loaded).
for (const table of MAP_TABLES) {
  const res = await withRetry(() => anon.from(table).select('id', { count: 'exact', head: true }));
  const count = res.count ?? 0;
  check(
    !res.error && count > 0,
    `read ${table} (${res.error ? res.error.message : `${count} rows`})`,
  );
}

// 2. RLS: anonymous writes to map tables are rejected.
for (const table of ['corridors', 'warming_centres']) {
  const denied = await withRetry(() =>
    anon.from(table).upsert({ id: 'SMOKE-ANON-MAP', status: null, data: {} }),
  );
  check(Boolean(denied.error), `anon write to ${table} is rejected by RLS`);
}

// 3. Realtime: a channel per map table reaches SUBSCRIBED.
const statuses = new Map();
const channels = MAP_TABLES.map((table) =>
  anon
    .channel(`smoke-live-map-${table}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, () => undefined)
    .subscribe((status) => statuses.set(table, status)),
);

const deadline = Date.now() + 20_000;
while (Date.now() < deadline) {
  if (MAP_TABLES.every((t) => statuses.get(t) === 'SUBSCRIBED')) break;
  if (MAP_TABLES.some((t) => statuses.get(t) === 'CHANNEL_ERROR' || statuses.get(t) === 'TIMED_OUT')) break;
  await sleep(250);
}
for (const table of MAP_TABLES) {
  const status = statuses.get(table) ?? 'NO_RESPONSE';
  check(status === 'SUBSCRIBED', `realtime channel for ${table} subscribed (${status})`);
}
await Promise.all(channels.map((ch) => anon.removeChannel(ch)));

console.log('\nNote: a SUBSCRIBED channel does not prove the table is in the supabase_realtime publication; apply 20261219000000_live_map_realtime.sql and confirm there.');
console.log(failures.length === 0 ? '\nAll Live Map database checks passed.' : `\n${failures.length} check(s) failed.`);
process.exit(failures.length === 0 ? 0 : 1);
