// Realtime delivery check for the weather-to-operations tables (publishable key, read-only).
// Usage: node scripts/weather-realtime-check.mjs [seconds]   (default 300)
// Subscribes the way the app does (postgres_changes on public tables) and prints
// each event as it arrives. Writes nothing. Exits non-zero if a channel never subscribes.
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
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env.local');
  process.exit(1);
}

const seconds = Number(process.argv[2] ?? 300);
const TABLES = ['corridors', 'alerts', 'weather_current', 'weather_alerts', 'forecast_points'];
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const status = new Map();
const counts = new Map();
const started = Date.now();
const stamp = () => new Date().toISOString().slice(11, 19);

const channels = TABLES.map((table) =>
  client
    .channel(`weather-rt-${table}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
      const id = payload.new?.id ?? payload.old?.id ?? '?';
      const source = payload.new?.data?.source ?? '';
      const status = payload.new?.status ?? payload.old?.status ?? '';
      counts.set(table, (counts.get(table) ?? 0) + 1);
      console.log(`${stamp()} EVENT ${payload.eventType.padEnd(6)} ${table} id=${id} status=${status}${source ? ` source=${source}` : ''}`);
    })
    .subscribe((s) => {
      status.set(table, s);
      console.log(`${stamp()} CHANNEL ${table}: ${s}`);
    }),
);

await new Promise((r) => setTimeout(r, Math.min(20000, seconds * 1000)));
const failed = TABLES.filter((t) => status.get(t) !== 'SUBSCRIBED');
console.log(`${stamp()} subscribed: ${TABLES.length - failed.length}/${TABLES.length}${failed.length ? ` (not subscribed: ${failed.join(', ')})` : ''}`);

const remaining = Math.max(0, seconds * 1000 - (Date.now() - started));
await new Promise((r) => setTimeout(r, remaining));

console.log(`${stamp()} done. events: ${JSON.stringify(Object.fromEntries(counts))}`);
await Promise.all(channels.map((ch) => client.removeChannel(ch)));
process.exit(failed.length ? 1 : 0);
