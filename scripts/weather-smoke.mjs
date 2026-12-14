// Weather integration test: function auth, sync, and database results.
// Usage: SMOKE_EMAIL=... SMOKE_PASSWORD=... node scripts/weather-smoke.mjs
// The WeatherAPI key lives only in the Supabase secret WEATHERAPI_KEY.
import { readFileSync, existsSync } from 'node:fs';
import dns from 'node:dns';
import { createClient } from '@supabase/supabase-js';

// Prefer IPv4: Node's fetch tries IPv6 first and stalls on networks with broken IPv6.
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
const fnUrl = `${url}/functions/v1/weather-sync`;
let failures = 0;
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures += 1;
};

// Retry network-level failures only (idempotent: the sync upserts by id).
const isTransient = (text) => /fetch failed|timed? ?out|ECONNRESET|ETIMEDOUT|UND_ERR|Failed to send a request/i.test(text);
const retry = async (fn, attempts = 3) => {
  for (let i = 1; ; i++) {
    try {
      const res = await fn();
      const text = `${res?.error?.message ?? ''} ${res?.error?.context ?? ''}`;
      if (!res?.error || !isTransient(text) || i === attempts) return res;
    } catch (e) {
      if (!isTransient(`${e?.message ?? ''} ${e?.cause?.code ?? ''}`) || i === attempts) throw e;
    }
    await new Promise((r) => setTimeout(r, 1000 * i));
  }
};

const anonRes = await retry(() =>
  fetch(fnUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
);
check(anonRes.status === 401, `unauthenticated sync is rejected (HTTP ${anonRes.status})`);

const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { error: loginErr } = await client.auth.signInWithPassword({
  email: process.env.SMOKE_EMAIL ?? '',
  password: process.env.SMOKE_PASSWORD ?? '',
});
check(!loginErr, `sign in${loginErr ? `: ${loginErr.message}` : ''}`);
if (loginErr) process.exit(1);

const { data: result, error: fnErr } = await retry(() => client.functions.invoke('weather-sync', { body: {} }));
check(!fnErr && result?.ok === true, `signed-in sync${fnErr ? `: ${fnErr.message}` : ` (${result?.location})`}`);
check(result?.forecastDays === 7, `7-day forecast returned (${result?.forecastDays} days)`);

const { data: cur } = await client.from('weather_current').select('data,updated_at').eq('id', 'toronto').single();
check(cur?.data?.locationLabel === 'Toronto, ON', 'weather_current holds Toronto current conditions');
check(typeof cur?.data?.temperatureC === 'number' && typeof cur?.data?.windKmh === 'number', 'current temperature and wind are numeric');
check(['Low', 'Moderate', 'High', 'Critical'].includes(cur?.data?.riskLevel), `risk level is valid (${cur?.data?.riskLevel})`);
check(Date.now() - new Date(cur?.updated_at).getTime() < 120000, 'weather_current was updated within the last 2 minutes');

const { data: fc } = await client.from('forecast_points').select('data').order('id');
const days = (fc ?? []).map((r) => r.data).sort((a, b) => a.hourOffset - b.hourOffset);
check(days.length === 7, `forecast_points has 7 rows (${days.length})`);
check(days.every((d) => d.riskIndex >= 0 && d.riskIndex <= 0.98), 'every risk index is within 0..0.98');

const { count: alertCount } = await client.from('weather_alerts').select('id', { count: 'exact', head: true });
check(alertCount === result?.alerts, `weather_alerts matches upstream count (${alertCount})`);

console.log(failures ? `\n${failures} check(s) failed.` : '\nAll weather checks passed.');
process.exit(failures ? 1 : 0);
