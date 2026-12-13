import {
  ChartBar,
  Drop,
  Gauge,
  Path,
  ShieldCheck,
  TrendUp,
  Truck,
} from '@phosphor-icons/react';
import {
  FLEET_STATUS_ORDER,
  FLEET_STATUS_VISUALS,
  getHealthBarColor,
  ROUTE_STATUS_VISUALS,
} from '@/services/fleetPresentation';
import type {
  FleetRoute,
  FleetSummary,
  FleetVehicle,
  VehiclePerformance,
} from '@/types/fleet';

interface FleetAnalyticsPanelProps {
  summary: FleetSummary;
  performance: VehiclePerformance[];
  vehicles: FleetVehicle[];
  routes: FleetRoute[];
}

export function FleetAnalyticsPanel({
  summary,
  performance,
  vehicles,
  routes,
}: FleetAnalyticsPanelProps) {
  const topVehicles = [...performance]
    .sort((a, b) => b.distanceTodayKm - a.distanceTodayKm)
    .slice(0, 6);
  const maxDistance = Math.max(1, ...topVehicles.map((v) => v.distanceTodayKm));

  const typeRows = ['Snowplow', 'Salt Truck', 'Brine Tanker', 'Maintenance'].map(
    (type) => {
      const units = vehicles.filter((vehicle) => vehicle.type === type);
      const active = units.filter((vehicle) => vehicle.status === 'Active').length;
      const avgFuel =
        units.length === 0
          ? 0
          : Math.round(
              units.reduce((sum, unit) => sum + unit.fuelPct, 0) / units.length,
            );
      const distance = units.reduce(
        (sum, unit) => sum + unit.distanceTodayKm,
        0,
      );
      return { type, units: units.length, active, avgFuel, distance };
    },
  );

  const summaryCards = [
    {
      id: 'utilization',
      label: 'Fleet Utilization',
      value: `${summary.utilizationPct}%`,
      detail: `${summary.activeCount} active units`,
      Icon: TrendUp,
      tone: '#4ADE80',
    },
    {
      id: 'health',
      label: 'Average Health',
      value: `${summary.avgHealthPct}%`,
      detail: `${summary.overdueServiceCount} overdue service`,
      Icon: ShieldCheck,
      tone: getHealthBarColor(summary.avgHealthPct),
    },
    {
      id: 'distance',
      label: 'Distance Covered',
      value: `${summary.distanceTodayKm.toFixed(1)} km`,
      detail: 'Current shift',
      Icon: Path,
      tone: '#38BDF8',
    },
    {
      id: 'salt',
      label: 'Salt Applied',
      value: `${summary.saltUsedTodayT.toFixed(2)} t`,
      detail: `${summary.avgSaltPct}% average load remaining`,
      Icon: Drop,
      tone: '#F97316',
    },
    {
      id: 'routes',
      label: 'Route Completion',
      value: `${summary.routeCompletionPct}%`,
      detail: `${summary.completedRoutes}/${summary.totalRoutes} routes closed`,
      Icon: ChartBar,
      tone: '#4ADE80',
    },
    {
      id: 'cleared',
      label: 'Km Cleared',
      value: `${summary.completedRouteKm.toFixed(0)} km`,
      detail: `of ${summary.totalRouteKm.toFixed(0)} km planned`,
      Icon: Gauge,
      tone: '#38BDF8',
    },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      <section
        aria-label="Fleet performance summary"
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6"
      >
        {summaryCards.map((card) => (
          <div
            key={card.id}
            className="fg-glass-card rounded-[var(--radius-md)] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-ink-muted">{card.label}</span>
              <card.Icon
                size={15}
                weight="duotone"
                aria-hidden="true"
                style={{ color: card.tone }}
              />
            </div>
            <div className="fg-tabular mt-1.5 font-mono text-[20px] font-bold text-ink-primary">
              {card.value}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-ink-muted">
              {card.detail}
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <section className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5">
          <h2 className="text-[15px] font-semibold text-ink-primary">
            Fleet Status Distribution
          </h2>
          <p className="text-[11px] text-ink-muted">
            Current operational state across {summary.totalVehicles} units
          </p>
          <div className="mt-3 flex flex-col gap-2.5">
            {FLEET_STATUS_ORDER.map((status) => {
              const visual = FLEET_STATUS_VISUALS[status];
              const count = vehicles.filter(
                (vehicle) => vehicle.status === status,
              ).length;
              const pct =
                summary.totalVehicles === 0
                  ? 0
                  : Math.round((count / summary.totalVehicles) * 100);
              return (
                <div key={status}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: visual.hex }}
                      />
                      {status}
                    </span>
                    <span className="font-mono text-ink-primary">
                      {count} · {pct}%
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-frame">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: visual.hex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5">
          <h2 className="text-[15px] font-semibold text-ink-primary">
            Vehicle Type Performance
          </h2>
          <p className="text-[11px] text-ink-muted">
            Deployment mix, fuel readiness and shift distance
          </p>
          <div className="mt-3 overflow-x-auto rounded-[var(--radius-md)] border border-subtle">
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-subtle bg-elevated font-mono text-[10px] text-ink-muted uppercase">
                <tr>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2 text-right">Units</th>
                  <th className="px-3 py-2 text-right">Active</th>
                  <th className="px-3 py-2 text-right">Avg Fuel</th>
                  <th className="px-3 py-2 text-right">Distance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {typeRows.map((row) => (
                  <tr key={row.type}>
                    <td className="px-3 py-2 font-medium text-ink-primary">
                      {row.type}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-ink-secondary">
                      {row.units}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-ink-secondary">
                      {row.active}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-ink-secondary">
                      {row.avgFuel}%
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-ink-primary">
                      {row.distance.toFixed(1)} km
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <section className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Path size={18} className="text-emerald-accent" aria-hidden="true" />
            <div>
              <h2 className="text-[15px] font-semibold text-ink-primary">
                Route Completion Analytics
              </h2>
              <p className="text-[11px] text-ink-muted">
                Assigned, in-progress and completed winter routes
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2.5">
            {routes.map((route) => {
              const visual = ROUTE_STATUS_VISUALS[route.status];
              const pct = Math.round(
                (route.completedKm / Math.max(route.totalKm, 0.1)) * 100,
              );
              return (
                <div key={route.id}>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-secondary">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: visual.hex }}
                      />
                      <span className="truncate font-mono text-[10px] text-ink-primary">
                        {route.code}
                      </span>
                      <span className="truncate">{route.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                      {route.completedKm.toFixed(1)}/{route.totalKm.toFixed(1)} km ·{' '}
                      {pct}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-frame">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: visual.hex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Truck size={18} className="text-emerald-accent" aria-hidden="true" />
            <div>
              <h2 className="text-[15px] font-semibold text-ink-primary">
                Distance Leaderboard
              </h2>
              <p className="text-[11px] text-ink-muted">
                Top units by simulated shift distance
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2.5">
            {topVehicles.map((vehicle, index) => (
              <div key={vehicle.vehicleId}>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <span className="font-mono text-[10px] text-ink-muted">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate font-mono text-[11px] text-ink-primary">
                      {vehicle.callSign}
                    </span>
                    <span className="truncate text-[10px] text-ink-muted">
                      {vehicle.type}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-ink-primary">
                    {vehicle.distanceTodayKm.toFixed(1)} km
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-frame">
                  <div
                    className="h-full rounded-full bg-emerald-accent"
                    style={{
                      width: `${(vehicle.distanceTodayKm / maxDistance) * 100}%`,
                    }}
                  />
                </div>
                <div className="mt-0.5 flex items-center justify-between font-mono text-[9px] text-ink-muted">
                  <span>{vehicle.saltUsedTodayT.toFixed(2)} t salt</span>
                  <span>Route {vehicle.routeProgressPct}%</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
