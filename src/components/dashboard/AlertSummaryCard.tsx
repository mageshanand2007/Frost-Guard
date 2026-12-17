import { useMemo } from 'react';
import { Bell, WarningOctagon } from '@phosphor-icons/react';
import { countBySeverity, filterAlerts } from '@/services/alertService';
import type { AlertRecord, WorkspaceViewId } from '@/types/shell';

interface AlertSummaryCardProps {
  alerts: AlertRecord[];
  onNavigate: (view: WorkspaceViewId) => void;
}

/**
 * Dashboard summary of live (Open or Acknowledged) operational alerts. Counts
 * come from the Supabase-backed alerts list, so they update with Realtime.
 */
export function AlertSummaryCard({ alerts, onNavigate }: AlertSummaryCardProps) {
  const counts = useMemo(() => countBySeverity(alerts), [alerts]);
  const activeTotal = useMemo(
    () => filterAlerts(alerts, 'All', 'active').length,
    [alerts],
  );
  const tiles = [
    { id: 'critical', label: 'Critical', value: counts.Critical, tone: 'text-sev-critical' },
    { id: 'high', label: 'High', value: counts.High, tone: 'text-sev-high' },
  ];

  return (
    <section
      aria-labelledby="alert-summary-heading"
      className="fg-glass-card flex flex-col gap-3.5 rounded-[var(--radius-lg)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sev-critical-border bg-sev-critical-bg text-sev-critical">
          <Bell size={18} weight="duotone" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="alert-summary-heading"
            className="text-[16px] leading-5 font-semibold tracking-[-0.01em] text-ink-primary"
          >
            Alert Summary
          </h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">Live operational alerts</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:flex sm:items-center">
        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated px-3.5 py-2">
          <div className="text-[11px] text-ink-muted">Active</div>
          <div className="fg-tabular fg-heading text-[22px] leading-7 font-bold">{activeTotal}</div>
        </div>
        {tiles.map((tile) => (
          <div
            key={tile.id}
            className="rounded-[var(--radius-md)] border border-subtle bg-elevated px-3.5 py-2"
          >
            <div className="flex items-center gap-1 text-[11px] text-ink-muted">
              {tile.id === 'critical' && (
                <WarningOctagon size={12} weight="fill" className={tile.tone} aria-hidden="true" />
              )}
              {tile.label}
            </div>
            <div className={`fg-tabular fg-heading text-[22px] leading-7 font-bold ${tile.tone}`}>
              {tile.value}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onNavigate('incidents')}
        className="fg-focus-ring self-start rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 py-1.5 text-[12px] font-medium text-ink-primary hover:bg-hover sm:self-center"
      >
        View alerts
      </button>
    </section>
  );
}
