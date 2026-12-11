import { ArrowRight, Snowflake, Warning } from '@phosphor-icons/react';
import type { RiskLevel, WinterIncident } from '@/types/shell';

interface RecentIncidentsCardProps {
  incidents: WinterIncident[];
  onSelectIncident: (incident: WinterIncident) => void;
  onViewAll: () => void;
}

const BADGE_STYLES: Record<RiskLevel, string> = {
  Low: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
  Moderate: 'bg-sev-high-bg border-sev-high-border text-sev-high',
  High: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
  Critical: 'bg-sev-critical-solid border-sev-critical-solid text-white',
};

const ICON_WRAPPER_STYLES: Record<RiskLevel, string> = {
  Low: 'border-status-nominal-border bg-status-nominal-bg text-status-nominal',
  Moderate: 'border-sev-high-border bg-sev-high-bg text-sev-high',
  High: 'border-sev-critical-border bg-sev-critical-bg text-sev-critical',
  Critical: 'border-sev-critical-border bg-sev-critical-bg text-sev-critical',
};

export function RecentIncidentsCard({
  incidents,
  onSelectIncident,
  onViewAll,
}: RecentIncidentsCardProps) {
  return (
    <section
      aria-labelledby="recent-incidents-heading"
      className="fg-glass-card flex flex-col rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2
          id="recent-incidents-heading"
          className="text-[16px] font-semibold tracking-[-0.01em] text-ink-primary"
        >
          Recent Incidents
        </h2>

        <button
          type="button"
          onClick={onViewAll}
          className="fg-focus-ring inline-flex items-center gap-1 rounded-[var(--radius-xs)] px-1.5 py-0.5 text-[12px] font-medium text-ink-secondary transition-colors hover:text-emerald-accent"
        >
          <span>View All</span>
          <ArrowRight size={13} weight="regular" aria-hidden="true" />
        </button>
      </div>

      <ul className="flex flex-1 flex-col divide-y divide-subtle">
        {incidents.slice(0, 4).map((inc) => (
          <li key={inc.id} className="py-2 first:pt-0 last:pb-0">
            <button
              type="button"
              onClick={() => onSelectIncident(inc)}
              className="fg-focus-ring flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-1.5 py-1.5 text-left transition-colors duration-[var(--duration-fast)] hover:bg-hover"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${ICON_WRAPPER_STYLES[inc.riskLevel]}`}
                >
                  {inc.riskLevel === 'High' || inc.riskLevel === 'Critical' ? (
                    <Warning size={15} weight="duotone" aria-hidden="true" />
                  ) : (
                    <Snowflake size={15} weight="duotone" aria-hidden="true" />
                  )}
                </span>

                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-ink-primary">
                    {inc.title}
                  </div>
                  <div className="font-mono text-[11px] text-ink-muted">
                    {inc.reportedAgo}
                  </div>
                </div>
              </div>

              <span
                className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_STYLES[inc.riskLevel]}`}
              >
                {inc.riskLevel}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
