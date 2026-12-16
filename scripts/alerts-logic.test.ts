// Unit checks for operational-alert rules (no network, no React).
// Run with:  npm run test:alerts-logic
import assert from 'node:assert/strict';
import {
  alertDedupeKey,
  buildAlertRecord,
  countBySeverity,
  filterAlerts,
  findLiveDuplicate,
  planAlertTransition,
  riskFromSeverityLabel,
  severityLabel,
} from '@/services/alertService';
import type { AlertRecord } from '@/types/shell';

let passed = 0;
const failures: string[] = [];
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${err instanceof Error ? err.message : String(err)}`);
  }
}

const T0 = '2026-12-16T10:00:00.000Z';
const T1 = '2026-12-16T10:05:00.000Z';
const T2 = '2026-12-16T10:09:00.000Z';

function alert(overrides: Partial<AlertRecord> & { id: string }): AlertRecord {
  return {
    createdAt: T0,
    title: 'Black ice',
    corridor: 'Gardiner Expy',
    riskLevel: 'High',
    channel: 'Internal',
    incidentId: null,
    status: 'Open',
    dedupeKey: alertDedupeKey('Gardiner Expy', 'Black ice'),
    acknowledgedAt: null,
    resolvedAt: null,
    ...overrides,
  };
}

test('severity: Moderate is shown as Medium and maps back for filtering', () => {
  assert.equal(severityLabel('Moderate'), 'Medium');
  assert.equal(severityLabel('Critical'), 'Critical');
  assert.equal(riskFromSeverityLabel('Medium'), 'Moderate');
  assert.equal(riskFromSeverityLabel('Low'), 'Low');
});

test('dedupe key: same corridor and title match regardless of case and spacing', () => {
  assert.equal(
    alertDedupeKey('  Gardiner   Expy ', 'BLACK  ice'),
    alertDedupeKey('gardiner expy', 'black ice'),
  );
  assert.notEqual(alertDedupeKey('Gardiner Expy', 'Black ice'), alertDedupeKey('DVP', 'Black ice'));
});

test('duplicates: only live (Open or Acknowledged) alerts block a new one', () => {
  const key = alertDedupeKey('Gardiner Expy', 'Black ice');
  assert.equal(findLiveDuplicate([alert({ id: 'A', status: 'Resolved' })], key), undefined);
  assert.equal(findLiveDuplicate([alert({ id: 'A', status: 'Open' })], key)?.id, 'A');
  assert.equal(findLiveDuplicate([alert({ id: 'A', status: 'Acknowledged' })], key)?.id, 'A');
  assert.equal(findLiveDuplicate([alert({ id: 'A' })], alertDedupeKey('DVP', 'Black ice')), undefined);
});

test('build: a new alert starts Open with a dedupe key and no lifecycle timestamps', () => {
  const record = buildAlertRecord(
    { id: 'ALR-TOR-26-0420', title: ' Black ice ', corridor: 'Gardiner Expy', riskLevel: 'High', channel: 'Internal', incidentId: 'TOR-26-0420' },
    T0,
  );
  assert.equal(record.id, 'ALR-TOR-26-0420');
  assert.equal(record.status, 'Open');
  assert.equal(record.title, 'Black ice');
  assert.equal(record.dedupeKey, alertDedupeKey('Gardiner Expy', 'Black ice'));
  assert.equal(record.acknowledgedAt, null);
  assert.equal(record.resolvedAt, null);
});

test('lifecycle: Open -> Acknowledged records the time, and only from Open', () => {
  const acked = planAlertTransition(alert({ id: 'A' }), 'Acknowledged', T1);
  assert.equal(acked.ok, true);
  if (acked.ok) {
    assert.equal(acked.next.status, 'Acknowledged');
    assert.equal(acked.next.acknowledgedAt, T1);
  }
  const again = planAlertTransition(alert({ id: 'A', status: 'Acknowledged' }), 'Acknowledged', T1);
  assert.equal(again.ok, false);
});

test('lifecycle: Open and Acknowledged can resolve; Resolved is terminal', () => {
  const fromOpen = planAlertTransition(alert({ id: 'A' }), 'Resolved', T2);
  assert.ok(fromOpen.ok && fromOpen.next.status === 'Resolved' && fromOpen.next.resolvedAt === T2);
  const fromAcked = planAlertTransition(alert({ id: 'A', status: 'Acknowledged', acknowledgedAt: T1 }), 'Resolved', T2);
  assert.ok(fromAcked.ok && fromAcked.next.acknowledgedAt === T1, 'acknowledgement time is kept');
  const resolved = alert({ id: 'A', status: 'Resolved', resolvedAt: T2 });
  assert.equal(planAlertTransition(resolved, 'Resolved', T2).ok, false);
  assert.equal(planAlertTransition(resolved, 'Acknowledged', T2).ok, false);
});

test('filter: severity filter uses Medium for Moderate; newest first', () => {
  const list = [
    alert({ id: 'OLD', riskLevel: 'Moderate', createdAt: T0 }),
    alert({ id: 'NEW', riskLevel: 'Moderate', createdAt: T2, dedupeKey: 'x' }),
    alert({ id: 'CRIT', riskLevel: 'Critical', createdAt: T1, dedupeKey: 'y' }),
  ];
  assert.deepEqual(filterAlerts(list, 'Medium', 'all').map((a) => a.id), ['NEW', 'OLD']);
  assert.deepEqual(filterAlerts(list, 'All', 'all').map((a) => a.id), ['NEW', 'CRIT', 'OLD']);
});

test('filter: active scope excludes resolved; resolved scope shows only resolved', () => {
  const list = [
    alert({ id: 'OPEN' }),
    alert({ id: 'ACK', status: 'Acknowledged', acknowledgedAt: T1, dedupeKey: 'k2' }),
    alert({ id: 'DONE', status: 'Resolved', resolvedAt: T2, dedupeKey: 'k3' }),
  ];
  assert.deepEqual(filterAlerts(list, 'All', 'active').map((a) => a.id).sort(), ['ACK', 'OPEN']);
  assert.deepEqual(filterAlerts(list, 'All', 'resolved').map((a) => a.id), ['DONE']);
});

test('counts: only live alerts count toward severity totals', () => {
  const list = [
    alert({ id: 'A', riskLevel: 'Low' }),
    alert({ id: 'B', riskLevel: 'Low', status: 'Resolved', resolvedAt: T2, dedupeKey: 'k2' }),
    alert({ id: 'C', riskLevel: 'Critical', dedupeKey: 'k3' }),
  ];
  assert.deepEqual(countBySeverity(list), { Critical: 1, High: 0, Medium: 0, Low: 1 });
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  console.log(`Failed: ${failures.join('; ')}`);
  process.exit(1);
}
