import { Truck } from '@phosphor-icons/react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { getVehicleRoute } from '@/services/fleetAnalytics';
import {
  getHealthBarColor,
  getVehicleStatusVariant,
} from '@/services/fleetPresentation';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';

interface FleetRosterProps {
  vehicles: FleetVehicle[];
  routes: FleetRoute[];
  selectedVehicleId: string | null;
  onSelectVehicle: (id: string) => void;
}

function MiniBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="mt-1 h-1.5 w-full min-w-[44px] overflow-hidden rounded-full bg-frame">
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function FleetRoster({
  vehicles,
  routes,
  selectedVehicleId,
  onSelectVehicle,
}: FleetRosterProps) {
  return (
    <section
      aria-labelledby="fleet-roster-heading"
      className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="fleet-roster-heading"
            className="text-[16px] font-semibold text-ink-primary"
          >
            Fleet Roster
          </h2>
          <p className="text-[12px] text-ink-muted">
            Select any unit to inspect its profile, route and maintenance state.
          </p>
        </div>
        <span className="font-mono text-[11px] text-ink-muted">
          {vehicles.length} unit{vehicles.length === 1 ? '' : 's'} shown
        </span>
      </div>

      {vehicles.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-subtle bg-elevated px-4 py-10 text-center">
          <Truck size={26} className="mb-2 text-ink-muted" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink-primary">
            No fleet units match these filters
          </p>
          <p className="mt-1 text-[12px] text-ink-muted">
            Adjust the status, type, area or search filters to widen the roster.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-subtle">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-subtle bg-elevated font-mono text-[10px] text-ink-muted uppercase">
              <tr>
                <th className="px-3.5 py-2.5">Unit</th>
                <th className="px-3.5 py-2.5">Type</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Operator</th>
                <th className="px-3.5 py-2.5">Route</th>
                <th className="px-3.5 py-2.5 text-right">Fuel</th>
                <th className="px-3.5 py-2.5 text-right">Salt</th>
                <th className="px-3.5 py-2.5 text-right">Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {vehicles.map((vehicle) => {
                const route = getVehicleRoute(vehicle, routes);
                const isSelected = vehicle.id === selectedVehicleId;
                return (
                  <tr
                    key={vehicle.id}
                    onClick={() => onSelectVehicle(vehicle.id)}
                    className={`cursor-pointer transition-colors hover:bg-hover ${
                      isSelected ? 'bg-selected' : ''
                    }`}
                  >
                    <td className="px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectVehicle(vehicle.id);
                        }}
                        className="fg-focus-ring block rounded-[var(--radius-xs)] text-left"
                      >
                        <span className="block font-mono text-[12px] font-semibold text-ink-primary">
                          {vehicle.callSign}
                        </span>
                        <span className="block font-mono text-[10px] text-ink-muted">
                          {vehicle.id} · {vehicle.plate}
                        </span>
                      </button>
                    </td>
                    <td className="px-3.5 py-2.5 text-[12px] text-ink-secondary">
                      {vehicle.type}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <StatusBadge
                        variant={getVehicleStatusVariant(vehicle.status)}
                        code={vehicle.status.toUpperCase()}
                        label={`${vehicle.telemetry.speedKmh} km/h`}
                      />
                    </td>
                    <td className="px-3.5 py-2.5 text-[12px] text-ink-secondary">
                      {vehicle.operator}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="block font-mono text-[11px] text-ink-primary">
                        {route ? route.code : '—'}
                      </span>
                      <span className="block text-[10px] text-ink-muted">
                        {route
                          ? `${route.completedKm.toFixed(1)}/${route.totalKm.toFixed(1)} km`
                          : 'No route assigned'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <span className="fg-tabular font-mono text-[11px] text-ink-primary">
                        {vehicle.fuelPct}%
                      </span>
                      <MiniBar value={vehicle.fuelPct} color="#168BEB" />
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <span className="fg-tabular font-mono text-[11px] text-ink-primary">
                        {vehicle.saltLoadPct}%
                      </span>
                      <MiniBar value={vehicle.saltLoadPct} color="#F97316" />
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <span className="fg-tabular font-mono text-[11px] text-ink-primary">
                        {vehicle.healthPct}%
                      </span>
                      <MiniBar
                        value={vehicle.healthPct}
                        color={getHealthBarColor(vehicle.healthPct)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
