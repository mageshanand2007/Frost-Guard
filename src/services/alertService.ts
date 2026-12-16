import type { AlertRecord, AlertStatus, RiskLevel } from '@/types/shell';

/**
 * Pure operational-alert rules: duplicate detection, lifecycle transitions,
 * severity labels and filtering. No React or Supabase access, so the rules can
 * be tested directly. The database enforces the same rules (see migration
 * 20261216100000_operational_alerts.sql) as the final guarantee.
 */

/** Dashboard label for each stored severity. Storage keeps 'Moderate'; the UI shows 'Medium'. */
export type AlertSeverityLabel = 'Critical' | 'High' | 'Medium' | 'Low';
export const ALERT_SEVERITY_LABELS: AlertSeverityLabel[] = ['Critical', 'High', 'Medium', 'Low'];

export type AlertSeverityFilter = AlertSeverityLabel | 'All';

/** 'active' = Open or Acknowledged; 'resolved' = Resolved; 'all' = everything. */
export type AlertScope = 'active' | 'resolved' | 'all';

export function severityLabel(level: RiskLevel): AlertSeverityLabel {
  return level === 'Moderate' ? 'Medium' : level;
}

export function riskFromSeverityLabel(label: AlertSeverityLabel): RiskLevel {
  return label === 'Medium' ? 'Moderate' : label;
}

function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Two alerts are duplicates when they name the same corridor and the same title. */
export function alertDedupeKey(corridor: string, title: string): string {
  return `${normalise(corridor)}|${normalise(title)}`;
}

export function isLive(status: AlertStatus): boolean {
  return status === 'Open' || status === 'Acknowledged';
}

/** An Open or Acknowledged alert that would be a duplicate of a new one, if any. */
export function findLiveDuplicate(
  alerts: AlertRecord[],
  dedupeKey: string,
): AlertRecord | undefined {
  return alerts.find((alert) => isLive(alert.status) && alert.dedupeKey === dedupeKey);
}

export interface NewAlertInput {
  id: string;
  title: string;
  corridor: string;
  riskLevel: RiskLevel;
  channel: AlertRecord['channel'];
  incidentId: string | null;
}

export function buildAlertRecord(input: NewAlertInput, nowIso: string): AlertRecord {
  return {
    id: input.id,
    createdAt: nowIso,
    title: input.title.trim(),
    corridor: input.corridor.trim(),
    riskLevel: input.riskLevel,
    channel: input.channel,
    incidentId: input.incidentId,
    status: 'Open',
    dedupeKey: alertDedupeKey(input.corridor, input.title),
    acknowledgedAt: null,
    resolvedAt: null,
  };
}

export type AlertTransition = 'Acknowledged' | 'Resolved';

export type TransitionOutcome = { ok: true; next: AlertRecord } | { ok: false; error: string };

/**
 * Lifecycle: Open -> Acknowledged -> Resolved. Open may also resolve directly.
 * Resolved is terminal. The database rejects the same transitions.
 */
export function planAlertTransition(
  alert: AlertRecord,
  to: AlertTransition,
  nowIso: string,
): TransitionOutcome {
  if (to === 'Acknowledged') {
    if (alert.status !== 'Open') {
      return { ok: false, error: `${alert.id} is ${alert.status.toLowerCase()} and cannot be acknowledged.` };
    }
    return { ok: true, next: { ...alert, status: 'Acknowledged', acknowledgedAt: nowIso } };
  }
  if (alert.status === 'Resolved') {
    return { ok: false, error: `${alert.id} is already resolved.` };
  }
  return { ok: true, next: { ...alert, status: 'Resolved', resolvedAt: nowIso } };
}

export function filterAlerts(
  alerts: AlertRecord[],
  severity: AlertSeverityFilter,
  scope: AlertScope,
): AlertRecord[] {
  return alerts
    .filter((alert) => severity === 'All' || severityLabel(alert.riskLevel) === severity)
    .filter((alert) => {
      if (scope === 'all') return true;
      if (scope === 'resolved') return alert.status === 'Resolved';
      return isLive(alert.status);
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function countBySeverity(alerts: AlertRecord[]): Record<AlertSeverityLabel, number> {
  const counts: Record<AlertSeverityLabel, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const alert of alerts) {
    if (isLive(alert.status)) counts[severityLabel(alert.riskLevel)] += 1;
  }
  return counts;
}
