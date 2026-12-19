import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Broadcast, CheckCircle, Clock, CloudSnow, Warning } from '@phosphor-icons/react';
import { useOperationalData } from '@/data/OperationalDataProvider';
import {
  ALERT_SEVERITY_LABELS,
  countBySeverity,
  filterAlerts,
  severityLabel,
  type AlertScope,
  type AlertSeverityFilter,
} from '@/services/alertService';
import type { AlertRecord, AlertStatus, WeatherAlertRecord } from '@/types/shell';

/** How long an alert that arrived over Realtime stays flagged as new. */
const NEW_FLAG_MS = 10_000;

const SCOPE_OPTIONS: { id: AlertScope; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'all', label: 'All' },
];

const SEVERITY_BADGE: Record<string, string> = {
  Critical: 'bg-sev-critical-solid border-sev-critical-solid text-white',
  High: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
  Medium: 'bg-sev-high-bg border-sev-high-border text-sev-high',
  Low: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
};

const STATUS_BADGE: Record<AlertStatus, string> = {
  Open: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
  Acknowledged: 'bg-sev-advisory-bg border-sev-advisory-border text-sev-advisory',
  Resolved: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
};

const TORONTO_TIME = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function formatToronto(iso: string | null): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '—';
  return `${TORONTO_TIME.format(new Date(parsed))} EST`;
}

function relativeAge(iso: string, now: number): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

/**
 * Operational alerts from Supabase (alerts table) with severity filters,
 * acknowledge/resolve actions, timestamps and Realtime arrival. Weather alerts
 * from WeatherAPI are shown read-only, because the sync overwrites those rows.
 */
export function OperationalAlertsPanel() {
  const ops = useOperationalData();
  const { alerts, weatherAlerts, loading, transitionAlert } = ops;

  const [severity, setSeverity] = useState<AlertSeverityFilter>('All');
  const [scope, setScope] = useState<AlertScope>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());

  // Ids seen so far. Alerts present at the first load are not "new"; later arrivals are.
  const seenRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (loading) return;
    const ids = alerts.map((alert) => alert.id);
    if (seenRef.current === null) {
      seenRef.current = new Set(ids);
      return;
    }
    const arrived = ids.filter((id) => !seenRef.current?.has(id));
    if (arrived.length === 0) return;
    arrived.forEach((id) => seenRef.current?.add(id));
    setFlagged((prev) => new Set([...prev, ...arrived]));
    window.setTimeout(() => {
      setFlagged((prev) => {
        const next = new Set(prev);
        arrived.forEach((id) => next.delete(id));
        return next;
      });
    }, NEW_FLAG_MS);
  }, [alerts, loading]);

  // Keep the "x m ago" labels fresh.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const counts = useMemo(() => countBySeverity(alerts), [alerts]);
  const visible = useMemo(
    () => filterAlerts(alerts, severity, scope),
    [alerts, severity, scope],
  );
  const liveCount = alerts.filter((a) => a.status !== 'Resolved').length;

  const act = async (alert: AlertRecord, to: 'Acknowledged' | 'Resolved') => {
    setBusyId(alert.id);
    const result = await transitionAlert(alert.id, to);
    setBusyId(null);
    if (!result.ok) {
      setNotice({ text: result.message ?? 'Alert update failed.', isError: true });
      return;
    }
    const verb = to === 'Acknowledged' ? 'acknowledged' : 'resolved';
    setNotice({
      text: `${alert.id} ${verb}${result.persisted ? '' : ' (offline seed mode: not saved to Supabase)'}.`,
      isError: false,
    });
  };

  return (
    <section
      aria-labelledby="operational-alerts-title"
      className="fg-glass-card rounded-[var(--radius-lg)] p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-sev-critical-border bg-sev-critical-bg text-sev-critical">
            <Bell size={18} weight="duotone" aria-hidden="true" />
          </span>
          <div>
            <h2 id="operational-alerts-title" className="text-[16px] font-semibold text-ink-primary">
              Operational Alerts
            </h2>
            <p className="text-[12px] text-ink-muted">
              {liveCount} live · new alerts appear here as they are logged
            </p>
          </div>
        </div>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-emerald-border bg-emerald-tint px-2.5 font-mono text-[10px] font-semibold text-emerald-accent">
          <Broadcast size={11} aria-hidden="true" />
          REALTIME
        </span>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filter by severity" className="flex flex-wrap gap-1.5">
          {(['All', ...ALERT_SEVERITY_LABELS] as AlertSeverityFilter[]).map((level) => {
            const active = severity === level;
            const count = level === 'All' ? liveCount : counts[level];
            return (
              <button
                key={level}
                type="button"
                aria-pressed={active}
                onClick={() => setSeverity(level)}
                className={`fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium ${
                  active
                    ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                    : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
                }`}
              >
                <span>{level}</span>
                <span className="font-mono text-[10px] text-ink-muted">{count}</span>
              </button>
            );
          })}
        </div>
        <div role="group" aria-label="Filter by status" className="ml-auto flex gap-1.5">
          {SCOPE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={scope === option.id}
              onClick={() => setScope(option.id)}
              className={`fg-focus-ring h-8 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium ${
                scope === option.id
                  ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                  : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          role={notice.isError ? 'alert' : 'status'}
          aria-live="polite"
          className={`mb-3 rounded-[var(--radius-sm)] border px-3 py-2 text-[12px] font-medium text-ink-primary ${
            notice.isError
              ? 'border-sev-critical-border bg-sev-critical-bg'
              : 'border-emerald-border bg-emerald-tint'
          }`}
        >
          {notice.text}
        </div>
      )}

      {loading ? (
        <p role="status" className="rounded-[var(--radius-sm)] border border-subtle bg-elevated px-3 py-6 text-center text-[12px] text-ink-muted">
          Loading operational alerts from Supabase…
        </p>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-[var(--radius-sm)] border border-subtle bg-elevated px-3 py-6 text-center">
          <CheckCircle size={20} className="text-status-nominal" aria-hidden="true" />
          <p className="text-[13px] font-semibold text-ink-primary">
            {alerts.length === 0 ? 'No operational alerts logged' : 'No alerts match these filters'}
          </p>
          <p className="text-[12px] text-ink-muted">
            {alerts.length === 0
              ? 'Use Raise Alert to log one. It will appear here for every open dashboard.'
              : 'Change the severity or status filter to see other alerts.'}
          </p>
        </div>
      ) : (
        <ul aria-label="Operational alerts" className="flex flex-col gap-2">
          {visible.map((alert) => {
            const label = severityLabel(alert.riskLevel);
            const isNew = flagged.has(alert.id);
            const busy = busyId === alert.id;
            return (
              <li
                key={alert.id}
                className={`flex flex-col gap-2 rounded-[var(--radius-sm)] border bg-elevated p-3 sm:flex-row sm:items-center sm:justify-between ${
                  isNew ? 'border-sev-critical-border' : 'border-subtle'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-[var(--radius-xs)] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${SEVERITY_BADGE[label]}`}>
                      {label}
                    </span>
                    <span className={`rounded-[var(--radius-xs)] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${STATUS_BADGE[alert.status]}`}>
                      {alert.status}
                    </span>
                    {isNew && (
                      <span className="rounded-[var(--radius-xs)] bg-sev-critical-solid px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white uppercase">
                        New
                      </span>
                    )}
                    {alert.source === 'weather' && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full border border-sev-advisory-border bg-sev-advisory-bg px-2 py-0.5 text-[10px] font-semibold text-sev-advisory"
                        title="Generated automatically from the WeatherAPI forecast"
                      >
                        <CloudSnow size={11} weight="fill" aria-hidden="true" />
                        Weather
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-ink-muted">{alert.id}</span>
                  </div>
                  <p className="mt-1 truncate text-[13px] font-semibold text-ink-primary">{alert.title}</p>
                  <p className="text-[11px] text-ink-secondary">
                    {alert.corridor} · {alert.source === 'weather' ? 'WeatherAPI forecast' : alert.channel}
                  </p>
                  {alert.source === 'weather' && alert.detail && (
                    <p className="mt-0.5 text-[11px] text-ink-muted">{alert.detail}</p>
                  )}
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 font-mono text-[10px] text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} aria-hidden="true" />
                      Raised {formatToronto(alert.createdAt)} ({relativeAge(alert.createdAt, now)})
                    </span>
                    {alert.acknowledgedAt && <span>Acknowledged {formatToronto(alert.acknowledgedAt)}</span>}
                    {alert.resolvedAt && <span>Resolved {formatToronto(alert.resolvedAt)}</span>}
                  </div>
                </div>

                <div className="flex shrink-0 gap-1.5">
                  {alert.status === 'Open' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void act(alert, 'Acknowledged')}
                      aria-label={`Acknowledge ${alert.id}`}
                      className="fg-focus-ring h-8 rounded-[var(--radius-sm)] border border-strong bg-surface-solid px-3 text-[11px] font-medium text-ink-primary hover:bg-hover disabled:opacity-50"
                    >
                      Acknowledge
                    </button>
                  )}
                  {alert.status !== 'Resolved' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void act(alert, 'Resolved')}
                      aria-label={`Resolve ${alert.id}`}
                      className="fg-focus-ring inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] bg-action px-3 text-[11px] font-semibold text-on-action hover:bg-action-hover disabled:opacity-50"
                    >
                      <CheckCircle size={12} aria-hidden="true" />
                      <span>{busy ? 'Saving…' : 'Resolve'}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <WeatherAlertList alerts={weatherAlerts} />
    </section>
  );
}

function WeatherAlertList({ alerts }: { alerts: WeatherAlertRecord[] }) {
  if (alerts.length === 0) return null;
  return (
    <div className="mt-4 border-t border-subtle pt-3">
      <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold text-ink-muted uppercase">
        <Warning size={12} aria-hidden="true" />
        Weather alerts issued for Toronto · read-only (WeatherAPI sync)
      </p>
      <ul aria-label="Weather alerts" className="flex flex-col gap-1.5">
        {alerts.map((alert) => (
          <li key={alert.id} className="rounded-[var(--radius-sm)] border border-subtle bg-elevated px-3 py-2">
            <p className="text-[12px] font-medium text-ink-primary">{alert.headline}</p>
            {/* WeatherAPI times are local to the forecast location, so they are shown as issued. */}
            <p className="font-mono text-[10px] text-ink-muted">
              {alert.severity ?? 'Severity n/a'}
              {alert.effective && ` · from ${alert.effective}`}
              {alert.expires && ` · until ${alert.expires}`}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
