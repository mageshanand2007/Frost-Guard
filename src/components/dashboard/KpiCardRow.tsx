import {
  Broadcast,
  ShieldCheck,
  Snowflake,
  Stack,
  WarningOctagon,
} from '@phosphor-icons/react';
import type { RiskLevel, WorkspaceViewId } from '@/types/shell';

interface KpiCardRowProps {
  activeIncidentsCount: number;
  highRiskCorridorsCount: number;
  sensorsOnlineCount: number;
  sensorsUptimePct: string;
  corridorsMonitoredLabel: string;
  avgRiskIndex: string;
  overallRiskLevel: RiskLevel;
  onNavigate: (view: WorkspaceViewId) => void;
}

export function KpiCardRow({
  activeIncidentsCount,
  highRiskCorridorsCount,
  sensorsOnlineCount,
  sensorsUptimePct,
  corridorsMonitoredLabel,
  avgRiskIndex,
  overallRiskLevel,
  onNavigate,
}: KpiCardRowProps) {
  return (
    <section aria-label="Operational telemetry KPIs">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {/* 1. Active Incidents */}
        <button
          type="button"
          onClick={() => onNavigate('incidents')}
          className="fg-glass-card fg-focus-ring group flex items-center gap-3.5 rounded-[var(--radius-lg)] px-4 py-3.5 text-left transition-colors duration-[var(--duration-fast)] hover:bg-hover"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-sev-critical-border bg-sev-critical-bg text-sev-critical">
            <WarningOctagon size={24} weight="duotone" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium text-ink-secondary">
              Active Incidents
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="fg-tabular text-[26px] leading-8 font-bold tracking-[-0.02em] text-ink-primary">
                {activeIncidentsCount}
              </span>
              <span className="inline-flex items-center rounded-full border border-sev-critical-border bg-sev-critical-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-sev-critical">
                ↑ +1
              </span>
            </div>
          </div>
        </button>

        {/* 2. High-Risk Corridors */}
        <button
          type="button"
          onClick={() => onNavigate('monitoring')}
          className="fg-glass-card fg-focus-ring group flex items-center gap-3.5 rounded-[var(--radius-lg)] px-4 py-3.5 text-left transition-colors duration-[var(--duration-fast)] hover:bg-hover"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-sev-advisory-border bg-sev-advisory-bg text-ice">
            <Stack size={24} weight="duotone" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium text-ink-secondary">
              High-Risk Corridors
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="fg-tabular text-[26px] leading-8 font-bold tracking-[-0.02em] text-ink-primary">
                {highRiskCorridorsCount}
              </span>
              <span className="inline-flex items-center rounded-full border border-sev-critical-border bg-sev-critical-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-sev-critical">
                ↑ +3
              </span>
            </div>
          </div>
        </button>

        {/* 3. RWIS Sensors Online */}
        <button
          type="button"
          onClick={() => onNavigate('monitoring')}
          className="fg-glass-card fg-focus-ring group flex items-center gap-3.5 rounded-[var(--radius-lg)] px-4 py-3.5 text-left transition-colors duration-[var(--duration-fast)] hover:bg-hover"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-emerald-border bg-emerald-tint text-emerald-accent">
            <Broadcast size={24} weight="duotone" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium text-ink-secondary">
              Sensors Online
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="fg-tabular text-[26px] leading-8 font-bold tracking-[-0.02em] text-ink-primary">
                {sensorsOnlineCount.toLocaleString('en-CA')}
              </span>
              <span className="inline-flex items-center rounded-full border border-status-nominal-border bg-status-nominal-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-status-nominal">
                {sensorsUptimePct}
              </span>
            </div>
          </div>
        </button>

        {/* 4. Corridors Monitored */}
        <button
          type="button"
          onClick={() => onNavigate('resources')}
          className="fg-glass-card fg-focus-ring group flex items-center gap-3.5 rounded-[var(--radius-lg)] px-4 py-3.5 text-left transition-colors duration-[var(--duration-fast)] hover:bg-hover"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-status-nominal-border bg-status-nominal-bg text-status-nominal">
            <Snowflake size={24} weight="duotone" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium text-ink-secondary">
              Corridors Monitored
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="fg-tabular truncate text-[24px] leading-8 font-bold tracking-[-0.02em] text-ink-primary">
                {corridorsMonitoredLabel}
              </span>
            </div>
          </div>
        </button>

        {/* 5. Winter Risk Index (Avg) */}
        <button
          type="button"
          onClick={() => onNavigate('prediction')}
          className="fg-glass-card fg-focus-ring group flex items-center gap-3.5 rounded-[var(--radius-lg)] px-4 py-3.5 text-left transition-colors duration-[var(--duration-fast)] hover:bg-hover sm:col-span-2 lg:col-span-1"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-sev-advisory-border bg-sev-advisory-bg text-ice">
            <ShieldCheck size={24} weight="duotone" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium text-ink-secondary">
              Risk Index (Avg)
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="fg-tabular text-[26px] leading-8 font-bold tracking-[-0.02em] text-ink-primary">
                {avgRiskIndex}
              </span>
              <span className="inline-flex items-center rounded-full border border-sev-high-border bg-sev-high-bg px-2 py-0.5 text-[11px] font-semibold text-sev-high">
                {overallRiskLevel}
              </span>
            </div>
          </div>
        </button>
      </div>
    </section>
  );
}
