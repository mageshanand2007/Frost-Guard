import {
  CheckCircle,
  Clock,
  Gauge,
  ShieldCheck,
  Warning,
  Wrench,
} from '@phosphor-icons/react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { isServiceOverdue } from '@/services/fleetAnalytics';
import {
  getHealthBarColor,
  getVehicleStatusVariant,
} from '@/services/fleetPresentation';
import type { FleetSummary, FleetVehicle } from '@/types/fleet';

interface MaintenancePanelProps {
  vehicles: FleetVehicle[];
  summary: FleetSummary;
  onSelectVehicle: (id: string) => void;
  onScheduleService: (vehicleId: string) => void;
  onCompleteService: (vehicleId: string) => void;
}

export function MaintenancePanel({
  vehicles,
  summary,
  onSelectVehicle,
  onScheduleService,
  onCompleteService,
}: MaintenancePanelProps) {
  const overdue = vehicles.filter((vehicle) => isServiceOverdue(vehicle));
  const inBay = vehicles.filter((vehicle) => vehicle.status === 'Maintenance');
  const openWorkOrders = vehicles.reduce(
    (sum, vehicle) => sum + vehicle.maintenance.openWorkOrders.length,
    0,
  );

  const cards = [
    {
      id: 'in-bay',
      label: 'In Maintenance Bay',
      value: String(inBay.length),
      detail: 'Units currently unavailable',
      Icon: Wrench,
      tone: '#D97706',
    },
    {
      id: 'overdue',
      label: 'Overdue Service',
      value: String(overdue.length),
      detail: 'Past date or odometer threshold',
      Icon: Warning,
      tone: '#EF4444',
    },
    {
      id: 'work-orders',
      label: 'Open Work Orders',
      value: String(openWorkOrders),
      detail: 'Across the Toronto fleet',
      Icon: Clock,
      tone: '#F97316',
    },
    {
      id: 'health',
      label: 'Average Health',
      value: `${summary.avgHealthPct}%`,
      detail: `${summary.totalVehicles} units monitored`,
      Icon: ShieldCheck,
      tone: getHealthBarColor(summary.avgHealthPct),
    },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      <section
        aria-label="Fleet maintenance summary"
        className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        {cards.map((card) => (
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

      {overdue.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-sev-critical-border bg-sev-critical-bg px-3.5 py-2.5 text-[12px]"
        >
          <Warning
            size={16}
            className="mt-0.5 shrink-0 text-sev-critical"
            aria-hidden="true"
          />
          <div>
            <div className="font-semibold text-ink-primary">
              {overdue.length} unit{overdue.length === 1 ? '' : 's'} past service
              interval
            </div>
            <div className="mt-0.5 text-ink-secondary">
              {overdue.map((vehicle) => `${vehicle.callSign} (${vehicle.healthPct}%)`).join(' · ')}
            </div>
          </div>
        </div>
      )}

      <section className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gauge size={18} className="text-emerald-accent" aria-hidden="true" />
            <div>
              <h2 className="text-[16px] font-semibold text-ink-primary">
                Service Schedule &amp; Vehicle Health
              </h2>
              <p className="text-[12px] text-ink-muted">
                Sorted by lowest health. Scheduling a unit moves it to maintenance
                and releases its route.
              </p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-ink-muted">
            {vehicles.length} units
          </span>
        </div>

        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-subtle">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-subtle bg-elevated font-mono text-[10px] text-ink-muted uppercase">
              <tr>
                <th className="px-3.5 py-2.5">Unit</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Health</th>
                <th className="px-3.5 py-2.5 text-right">Odometer</th>
                <th className="px-3.5 py-2.5 text-right">Next Service</th>
                <th className="px-3.5 py-2.5">Open Work Orders</th>
                <th className="px-3.5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {vehicles.map((vehicle) => {
                const serviceOverdue = isServiceOverdue(vehicle);
                return (
                  <tr
                    key={vehicle.id}
                    onClick={() => onSelectVehicle(vehicle.id)}
                    className="cursor-pointer transition-colors hover:bg-hover"
                  >
                    <td className="px-3.5 py-2.5">
                      <span className="block font-mono text-[11px] font-semibold text-ink-primary">
                        {vehicle.callSign}
                      </span>
                      <span className="block text-[10px] text-ink-muted">
                        {vehicle.type} · {vehicle.depot}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <StatusBadge
                        variant={getVehicleStatusVariant(vehicle.status)}
                        code={vehicle.status.toUpperCase()}
                        label={vehicle.area.split(' /')[0]}
                      />
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="fg-tabular w-8 text-right font-mono text-[11px] text-ink-primary">
                          {vehicle.healthPct}%
                        </span>
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-frame">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${vehicle.healthPct}%`,
                              backgroundColor: getHealthBarColor(vehicle.healthPct),
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-ink-secondary">
                      {vehicle.odometerKm.toLocaleString()} km
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <span
                        className={`block font-mono text-[11px] ${
                          serviceOverdue ? 'text-sev-high' : 'text-ink-primary'
                        }`}
                      >
                        {vehicle.maintenance.nextServiceKm.toLocaleString()} km
                      </span>
                      <span className="block text-[10px] text-ink-muted">
                        {vehicle.maintenance.nextServiceEst}
                        {serviceOverdue ? ' · overdue' : ''}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      {vehicle.maintenance.openWorkOrders.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-status-nominal">
                          <CheckCircle size={11} aria-hidden="true" />
                          Clear
                        </span>
                      ) : (
                        <span className="text-[10px] text-ink-secondary">
                          {vehicle.maintenance.openWorkOrders.join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      {vehicle.status === 'Maintenance' ? (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onCompleteService(vehicle.id);
                          }}
                          className="fg-focus-ring inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] bg-action px-2.5 text-[10px] font-semibold text-on-action hover:bg-action-hover"
                        >
                          <CheckCircle size={11} aria-hidden="true" />
                          Log Service
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onScheduleService(vehicle.id);
                          }}
                          className="fg-focus-ring inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[10px] font-medium text-ink-primary hover:bg-hover"
                        >
                          <Clock size={11} aria-hidden="true" />
                          Schedule
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
