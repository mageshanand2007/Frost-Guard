import {
  ChartBar,
  CheckCircle,
  Drop,
  GasPump,
  Path,
  Truck,
  Warning,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import type { ComponentType } from 'react';
import type { FleetSummary } from '@/types/fleet';

interface FleetKpiStripProps {
  summary: FleetSummary;
}

interface KpiCard {
  id: string;
  label: string;
  value: string;
  detail: string;
  tone: string;
  Icon: ComponentType<IconProps>;
}

export function FleetKpiStrip({ summary }: FleetKpiStripProps) {
  const cards: KpiCard[] = [
    {
      id: 'active',
      label: 'Active',
      value: String(summary.activeCount),
      detail: `of ${summary.totalVehicles} units`,
      tone: '#4ADE80',
      Icon: Truck,
    },
    {
      id: 'available',
      label: 'Available',
      value: String(summary.availableCount),
      detail: 'Depot ready',
      tone: '#38BDF8',
      Icon: CheckCircle,
    },
    {
      id: 'maintenance',
      label: 'Maintenance',
      value: String(summary.maintenanceCount),
      detail: `${summary.overdueServiceCount} service alerts`,
      tone: '#EAB308',
      Icon: Warning,
    },
    {
      id: 'offline',
      label: 'Offline',
      value: String(summary.offlineCount),
      detail: 'Out of service',
      tone: '#94A3B8',
      Icon: GasPump,
    },
    {
      id: 'distance',
      label: 'Distance Today',
      value: `${summary.distanceTodayKm.toFixed(1)} km`,
      detail: 'Fleet odometer delta',
      tone: '#38BDF8',
      Icon: Path,
    },
    {
      id: 'salt',
      label: 'Salt Used',
      value: `${summary.saltUsedTodayT.toFixed(2)} t`,
      detail: `${summary.avgSaltPct}% avg load`,
      tone: '#F97316',
      Icon: Drop,
    },
    {
      id: 'routes',
      label: 'Route Completion',
      value: `${summary.routeCompletionPct}%`,
      detail: `${summary.completedRoutes}/${summary.totalRoutes} routes closed`,
      tone: '#4ADE80',
      Icon: ChartBar,
    },
  ];

  return (
    <section
      aria-label="Fleet operations key performance indicators"
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-7"
    >
      {cards.map((card) => (
        <div
          key={card.id}
          className="fg-glass-card rounded-[var(--radius-md)] p-3 sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-ink-muted">
              {card.label}
            </span>
            <card.Icon
              size={15}
              weight="duotone"
              aria-hidden="true"
              style={{ color: card.tone }}
            />
          </div>
          <div className="fg-tabular mt-1.5 font-mono text-[19px] leading-6 font-bold text-ink-primary">
            {card.value}
          </div>
          <div className="mt-0.5 truncate text-[10px] text-ink-muted">
            {card.detail}
          </div>
        </div>
      ))}
    </section>
  );
}
