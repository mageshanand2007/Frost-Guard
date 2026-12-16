// Live database checks for operational alerts.
// Usage: SMOKE_EMAIL=... SMOKE_PASSWORD=... npm run test:alerts-db
// Reads VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY from .env.local.
// Requires migration 20261216100000_operational_alerts.sql to be applied.
//
// Checks: anonymous insert rejected; duplicate live alert rejected by the unique
// index; acknowledge and resolve through conditional updates; a stale second
// acknowledge is refused; illegal transitions rejected by the database; the
// data.status mirror; Realtime INSERT delivery; delete refused by RLS.
// Alerts have no delete policy by design, so this run cannot remove its rows.
// They are resolved and labelled "SMOKE TEST" in the corridor field.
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
const newClient = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const stamp = Date.now();
const corridor = 'SMOKE TEST corridor';
const title = `SMOKE TEST ${stamp}`;
const dedupeKey = `${corridor.toLowerCase()}|${title.toLowerCase()}`;
const idA = `ALR-SMOKE-${stamp}-A`;
const idB = `ALR-SMOKE-${stamp}-B`;
const idC = `ALR-SMOKE-${stamp}-C`;

const alertRow = (id, status, extra = {}) => ({
  id,
  status,
  data: {
    id, createdAt: new Date().toISOString(), title, corridor, riskLevel: 'Low', channel: 'Internal',
    incidentId: null, status, dedupeKey, acknowledgedAt: null, resolvedAt: null, ...extra,
  },
});

const anon = newClient();
const anonInsert = await anon.from('alerts').insert(alertRow(idA, 'Open'));
check(Boolean(anonInsert.error), 'anonymous insert into alerts is rejected by RLS');

const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
if (!email || !password) {
  check(false, 'set SMOKE_EMAIL and SMOKE_PASSWORD to run authenticated alert checks');
} else {
  const session = newClient();
  const { error: loginErr } = await session.auth.signInWithPassword({ email, password });
  check(!loginErr, `password login${loginErr ? `: ${loginErr.message}` : ''}`);

  if (!loginErr) {
    // Realtime: subscribe first, then raise the alert.
    const received = [];
    const channel = session.channel(`smoke-alerts-${stamp}`).on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'alerts' },
      (p) => received.push(p.new?.id),
    );
    const subStatus = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve('TIMEOUT'), 30000);
      channel.subscribe((s) => {
        if (s === 'SUBSCRIBED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') {
          clearTimeout(timer);
          resolve(s);
        }
      });
    });
    check(subStatus === 'SUBSCRIBED', `realtime subscription to alerts (${subStatus})`);

    const ins = await session.from('alerts').insert(alertRow(idA, 'Open'));
    check(!ins.error, `authenticated create alert${ins.error ? `: ${ins.error.message}` : ''}`);

    if (subStatus === 'SUBSCRIBED') {
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline && !received.includes(idA)) await sleep(250);
      check(received.includes(idA), `realtime delivers the new alert INSERT (events: ${received.length})`);
    }

    // Duplicate prevention: a second live alert with the same corridor and title is refused.
    const dup = await session.from('alerts').insert(alertRow(idB, 'Open'));
    check(
      Boolean(dup.error) && /alerts_open_dedupe_uidx/.test(dup.error?.message ?? ''),
      `duplicate live alert is refused by the unique index${dup.error ? '' : ' (insert succeeded: check the index)'}`,
    );

    // Lifecycle: Open -> Acknowledged, conditional on the stored status.
    const ack = await session
      .from('alerts')
      .update({ status: 'Acknowledged', data: alertRow(idA, 'Acknowledged', { acknowledgedAt: new Date().toISOString() }).data })
      .eq('id', idA)
      .eq('status', 'Open')
      .select('id');
    check(!ack.error && ack.data?.length === 1, `acknowledge applies while the alert is Open${ack.error ? `: ${ack.error.message}` : ''}`);

    // A second operator with a stale view (still expects Open) must not overwrite it.
    const staleAck = await session
      .from('alerts')
      .update({ status: 'Acknowledged', data: alertRow(idA, 'Acknowledged').data })
      .eq('id', idA)
      .eq('status', 'Open')
      .select('id');
    check(!staleAck.error && (staleAck.data ?? []).length === 0, 'stale acknowledge matches no row (conditional update)');

    // Database rejects an illegal backwards transition even if the client tries it.
    const backwards = await session
      .from('alerts')
      .update({ status: 'Open', data: alertRow(idA, 'Open').data })
      .eq('id', idA)
      .select('id');
    check(
      Boolean(backwards.error) && /invalid alert transition/.test(backwards.error?.message ?? ''),
      'Acknowledged -> Open is rejected by the lifecycle trigger',
    );

    const resolve = await session
      .from('alerts')
      .update({ status: 'Resolved', data: alertRow(idA, 'Resolved', { resolvedAt: new Date().toISOString() }).data })
      .eq('id', idA)
      .eq('status', 'Acknowledged')
      .select('id');
    check(!resolve.error && resolve.data?.length === 1, `resolve applies from Acknowledged${resolve.error ? `: ${resolve.error.message}` : ''}`);

    const readBack = await session.from('alerts').select('status,data').eq('id', idA).single();
    check(
      !readBack.error && readBack.data?.status === 'Resolved' && readBack.data?.data?.status === 'Resolved' && readBack.data?.data?.resolvedAt,
      'status column and data.status agree, and resolvedAt is stored',
    );

    // Resolving frees the dedupe key, so a new alert for the same corridor and title is allowed.
    const reopen = await session.from('alerts').insert(alertRow(idC, 'Open'));
    check(!reopen.error, `a new alert is allowed once the previous one is resolved${reopen.error ? `: ${reopen.error.message}` : ''}`);

    // Alerts cannot be deleted by any client (no delete policy).
    const del = await session.from('alerts').delete().eq('id', idC).select('id');
    const stillThere = await session.from('alerts').select('id').eq('id', idC);
    check(
      (del.data ?? []).length === 0 && (stillThere.data ?? []).length === 1,
      'delete of an alert affects no rows (audit record preserved)',
    );

    await session.removeChannel(channel);

    // Resolve the leftover live test alert so it does not appear as an active alert.
    await session
      .from('alerts')
      .update({ status: 'Resolved', data: alertRow(idC, 'Resolved', { resolvedAt: new Date().toISOString() }).data })
      .eq('id', idC)
      .eq('status', 'Open');

    // Persistence: a new session reads the same lifecycle state.
    await session.auth.signOut();
    const fresh = newClient();
    const relogin = await fresh.auth.signInWithPassword({ email, password });
    check(!relogin.error, 'second login for persistence check');
    const persisted = await fresh.from('alerts').select('status').eq('id', idA).single();
    check(!persisted.error && persisted.data?.status === 'Resolved', 'resolved alert survives a new session');
    await fresh.auth.signOut();
  }
}

info(`test rows use ids ${idA}, ${idC} and corridor "${corridor}"; they are resolved, not deleted`);
console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll alert checks passed.');
process.exit(failures.length ? 1 : 0);
