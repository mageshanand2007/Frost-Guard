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

const failures = [];
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures.push(msg);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Network-level failures only (never RLS/auth errors, which must not be retried).
const isTransient = (e) =>
  /fetch failed|timed? ?out|ECONNRESET|ETIMEDOUT|UND_ERR|socket/i.test(
    `${e?.message ?? ''} ${e?.details ?? ''} ${e?.cause?.code ?? ''} ${e?.cause?.message ?? ''}`,
  );

// Retry an idempotent supabase-js call (read, or upsert/update/delete by id)
// when it fails at the network layer. supabase-js returns { error } rather than throwing.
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

const errText = (e) => (e ? `: ${e.message}${e.code ? ` [${e.code}]` : ''}` : '');

const anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

for (const table of TABLES) {
  const res = await withRetry(() => anon.from(table).select('id', { count: 'exact', head: true }));
  // alerts is an append-only log and is intentionally empty in the seed.
  const needsRows = table !== 'alerts';
  const count = res.count ?? 0;
  check(!res.error && (!needsRows || count > 0), `read ${table} (${res.error ? res.error.message : `${count} rows`})`);
}

// RLS: anonymous (unauthenticated) writes must be rejected.
const denied = await withRetry(() => anon.from('incidents').upsert({ id: 'SMOKE-ANON', status: 'Active', data: {} }));
check(Boolean(denied.error), 'anon write to incidents is rejected by RLS');
for (const table of ['weather_current', 'weather_alerts']) {
  const r = await withRetry(() => anon.from(table).upsert({ id: 'SMOKE-ANON', status: 'x', data: {} }));
  check(Boolean(r.error), `anon write to ${table} is rejected by RLS`);
}

// Realtime helper: subscribe and resolve with the final status. Resolves with
// TIMEOUT after `timeoutMs` so a silent channel can never hang the run.
// The Realtime WebSocket is slow to open on some networks (5-20s observed), so
// the window is 30s and a timed-out attempt is retried once on a fresh channel.
const subscribeOnce = (client, table, onEvent, timeoutMs) =>
  new Promise((resolve) => {
    let channel;
    const timer = setTimeout(() => {
      if (channel) client.removeChannel(channel);
      resolve({ channel: null, status: 'TIMEOUT', err: new Error(`no SUBSCRIBED within ${timeoutMs / 1000}s`) });
    }, timeoutMs);
    channel = client
      .channel(`smoke-${table}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => onEvent?.(payload))
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timer);
          resolve({ channel, status, err });
        }
      });
  });
const subscribe = async (client, table, onEvent, timeoutMs = 30000) => {
  let res = await subscribeOnce(client, table, onEvent, timeoutMs);
  if (res.status !== 'SUBSCRIBED') res = await subscribeOnce(client, table, onEvent, timeoutMs);
  return res;
};

const rtAnon = await subscribe(anon, 'weather_current');
check(rtAnon.status === 'SUBSCRIBED', `anon realtime subscription to weather_current (${rtAnon.status}${rtAnon.err ? `: ${rtAnon.err.message}` : ''})`);
if (rtAnon.channel) await anon.removeChannel(rtAnon.channel);

// Authenticated checks. Credentials come from the environment only:
//   SMOKE_EMAIL=... SMOKE_PASSWORD=... node scripts/supabase-smoke.mjs
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
if (!email || !password) {
  check(false, 'set SMOKE_EMAIL and SMOKE_PASSWORD to run login/CRUD/logout checks');
} else {
  const session = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  // Auth calls are not retried: a retried sign-in could create duplicate sessions.
  const { error: loginErr } = await session.auth.signInWithPassword({ email, password });
  check(!loginErr, `password login${errText(loginErr)}`);

  if (!loginErr) {
    const id = `SMOKE-${Date.now()}`;
    const payload = { id, title: 'smoke test', status: 'Active' };
    // Diagnostics: every event the channel delivers, with its arrival time, so a
    // failure shows whether the socket delivers anything at all or only misses this row.
    let insertSeen = null;
    const received = [];
    const rt = await subscribe(session, 'incidents', (p) => {
      received.push({ at: Date.now(), type: p.eventType, id: p.new?.id ?? p.old?.id });
      if (p.new?.id === id) insertSeen = { ...p, at: Date.now() };
    });
    const subscribedAt = Date.now();
    check(rt.status === 'SUBSCRIBED', `authenticated realtime subscription to incidents (${rt.status}${rt.err ? `: ${rt.err.message}` : ''})`);
    // The insert below runs only after SUBSCRIBED is confirmed above.

    try {
      const ins = await withRetry(() => session.from('incidents').upsert({ id, status: 'Active', data: payload }));
      check(!ins.error, `authenticated create incident ${id}${errText(ins.error)}`);

      const insertedAt = Date.now();
      const deadline = insertedAt + 10000;
      while (!insertSeen && Date.now() < deadline) await sleep(250);
      const ms = insertSeen ? insertSeen.at - insertedAt : null;
      check(
        Boolean(insertSeen),
        `realtime delivers the INSERT event for the created incident (within 10s; ` +
          `subscribed ${insertedAt - subscribedAt} ms before insert; ` +
          `${received.length} event(s) received on the channel, ` +
          `${insertSeen ? `matched after ${ms} ms` : 'no matching event'})`,
      );

      // Diagnostic: if the first insert was missed, insert a second row well after
      // the subscription has settled. A delivered second row points to a readiness
      // race; no event for either row points to auth, publication or RLS.
      if (!insertSeen) {
        const id2 = `${id}-B`;
        await sleep(3000);
        const ins2 = await withRetry(() =>
          session.from('incidents').upsert({ id: id2, status: 'Active', data: { id: id2, title: 'smoke test', status: 'Active' } }),
        );
        const d2 = Date.now() + 10000;
        while (!received.some((e) => e.id === id2) && Date.now() < d2) await sleep(250);
        const got2 = received.some((e) => e.id === id2);
        console.log(
          `INFO  second insert ${id2} after settle: ${ins2.error ? `insert error ${ins2.error.message}` : got2 ? 'event DELIVERED (points to readiness race)' : 'no event (points to auth, publication or RLS)'}`,
        );
        const del2 = await withRetry(() => session.from('incidents').delete().eq('id', id2));
        if (del2.error) console.log(`INFO  cleanup of ${id2} failed: ${del2.error.message}`);
      }

      const read = await withRetry(() => session.from('incidents').select('data').eq('id', id).single());
      check(!read.error && read.data?.data?.title === 'smoke test', `authenticated read back of created incident${errText(read.error)}`);

      const upd = await withRetry(() =>
        session.from('incidents').update({ status: 'Contained', data: { ...payload, status: 'Contained' } }).eq('id', id),
      );
      check(!upd.error, `authenticated update incident status${errText(upd.error)}`);
    } finally {
      // Always remove the test row, even when an earlier check failed.
      const del = await withRetry(() => session.from('incidents').delete().eq('id', id));
      check(!del.error, `authenticated delete test incident${errText(del.error)}`);
      if (rt.channel) await session.removeChannel(rt.channel);
    }

    // Remove SMOKE-* rows left by earlier runs (only this prefix; real TOR-* incidents are untouched).
    const leftover = await withRetry(() => session.from('incidents').delete().like('id', 'SMOKE-%'));
    check(!leftover.error, `cleanup of leftover SMOKE-* incidents${errText(leftover.error)}`);

    const { error: outErr } = await session.auth.signOut();
    check(!outErr, `logout${errText(outErr)}`);
    const { data: afterSession } = await session.auth.getSession();
    check(!afterSession.session, 'no session remains in the client after logout');

    // Same client after logout: the user's token must no longer be sent, so the
    // write must be rejected. If it succeeds, the row id is printed for cleanup.
    const afterId = 'SMOKE-AFTER-LOGOUT';
    const after = await withRetry(() => session.from('incidents').upsert({ id: afterId, status: 'Active', data: {} }));
    check(Boolean(after.error), `write after logout is rejected${after.error ? '' : ` (row ${afterId} was written; delete it)`}`);
  }
}

console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll checks passed.');
process.exit(failures.length ? 1 : 0);
