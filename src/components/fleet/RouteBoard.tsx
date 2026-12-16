import { useState } from 'react';
import {
  CheckCircle,
  Clock,
  MapPin,
  Path,
  Play,
  Plus,
  Truck,
} from '@phosphor-icons/react';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import { ROUTE_STATUS_VISUALS } from '@/services/fleetPresentation';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';

interface RouteBoardProps {
  routes: FleetRoute[];
  vehicles: FleetVehicle[];
  selectedRouteId: string | null;
  onSelectRoute: (id: string) => void;
  onAssignRoute: (routeId: string, vehicleId: string) => void;
  onStartRoute: (routeId: string) => void;
  onCompleteRoute: (routeId: string) => void;
  /** Opens the route creation form. Omit to hide the action. */
  onCreateRoute?: () => void;
}

function progressOf(route: FleetRoute): number {
  return Math.round(
    (route.completedKm / Math.max(route.totalKm, 0.1)) * 100,
  );
}

export function RouteBoard({
  routes,
  vehicles,
  selectedRouteId,
  onSelectRoute,
  onAssignRoute,
  onStartRoute,
  onCompleteRoute,
  onCreateRoute,
}: RouteBoardProps) {
  const [assignTargets, setAssignTargets] = useState<Record<string, string>>({});

  const activeRoutes = routes
    .filter((route) => route.status !== 'Completed')
    .sort((a, b) => {
      const order: Record<FleetRoute['status'], number> = {
        'In Progress': 0,
        Assigned: 1,
        Unassigned: 2,
        Completed: 3,
      };
      return order[a.status] - order[b.status];
    });
  const completedRoutes = routes.filter((route) => route.status === 'Completed');

  const inProgressCount = routes.filter(
    (route) => route.status === 'In Progress',
  ).length;
  const assignedCount = routes.filter((route) => route.status === 'Assigned').length;
  const completedCount = completedRoutes.length;
  const totalKm = routes.reduce((sum, route) => sum + route.totalKm, 0);
  const completedKm = routes.reduce((sum, route) => sum + route.completedKm, 0);

  return (
    <div className="flex flex-col gap-3.5">
      <section className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-border bg-emerald-tint text-emerald-accent">
              <Path size={20} weight="duotone" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold text-ink-primary">
                Route Assignment Board
              </h2>
              <p className="text-[12px] text-ink-muted">
                Assign, start and close Toronto winter operations routes. Progress
                advances with the simulated AVL feed.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onCreateRoute && (
              <button
                type="button"
                onClick={onCreateRoute}
                className="fg-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] bg-action px-3.5 text-[12px] font-semibold text-on-action hover:bg-action-hover"
              >
                <Plus size={13} weight="bold" aria-hidden="true" />
                <span>New Route</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'In Progress', value: inProgressCount },
              { label: 'Assigned', value: assignedCount },
              { label: 'Completed', value: completedCount },
              {
                label: 'Km Cleared',
                value: `${completedKm.toFixed(0)}/${totalKm.toFixed(0)}`,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-[var(--radius-sm)] border border-subtle bg-elevated px-3 py-1.5 text-right"
              >
                <div className="font-mono text-[9px] tracking-[0.04em] text-ink-muted uppercase">
                  {stat.label}
                </div>
                <div className="fg-tabular font-mono text-[14px] font-semibold text-ink-primary">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        {activeRoutes.length === 0 && (
          <p className="rounded-[var(--radius-sm)] border border-subtle bg-elevated px-3 py-3 text-[12px] text-ink-muted">
            No open routes. Create a route on a corridor to dispatch it.
          </p>
        )}
        {activeRoutes.map((route) => {
          const visual = ROUTE_STATUS_VISUALS[route.status];
          const priority = getRiskColorConfig(route.priority);
          const progress = progressOf(route);
          const assignedVehicle = vehicles.find(
            (vehicle) => vehicle.id === route.assignedVehicleId,
          );
          const vehicleOptions = vehicles.filter(
            (vehicle) =>
              vehicle.status === 'Available' ||
              vehicle.id === route.assignedVehicleId,
          );
          const targetId =
            assignTargets[route.id] ?? route.assignedVehicleId ?? '';
          const isSelected = route.id === selectedRouteId;
          const canAssign =
            route.status === 'Assigned' || route.status === 'Unassigned';

          return (
            <article
              key={route.id}
              className={`fg-glass-card rounded-[var(--radius-lg)] border p-4 transition-colors ${
                isSelected ? 'border-emerald-border' : 'border-transparent'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectRoute(route.id)}
                aria-pressed={isSelected}
                className="fg-focus-ring block w-full rounded-[var(--radius-sm)] text-left"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-ink-muted">
                    {route.code}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${visual.badgeClass}`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: visual.hex }}
                    />
                    {route.status}
                  </span>
                </div>
                <h3 className="mt-1 text-[14px] font-semibold text-ink-primary">
                  {route.name}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={11} aria-hidden="true" />
                    {route.area}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: priority.hex }}
                    />
                    {route.priority} priority
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Truck size={11} aria-hidden="true" />
                    {assignedVehicle ? assignedVehicle.callSign : 'Unassigned'}
                  </span>
                </div>
              </button>

              <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-ink-muted">
                <span>
                  {route.completedKm.toFixed(1)} / {route.totalKm.toFixed(1)} km ·{' '}
                  {route.saltUsedT.toFixed(2)} t salt
                </span>
                <span>{progress}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-frame">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${progress}%`, backgroundColor: visual.hex }}
                />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {canAssign && (
                  <>
                    <select
                      value={targetId}
                      onChange={(event) =>
                        setAssignTargets((prev) => ({
                          ...prev,
                          [route.id]: event.target.value,
                        }))
                      }
                      aria-label={`Assign a vehicle to ${route.code}`}
                      className="fg-focus-ring h-8 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-strong bg-elevated px-2 text-[11px] text-ink-primary"
                    >
                      <option value="">Select available unit...</option>
                      {vehicleOptions.map((vehicle) => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.callSign} · {vehicle.type} ({vehicle.fuelPct}% fuel)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={
                        !targetId || targetId === route.assignedVehicleId
                      }
                      onClick={() => onAssignRoute(route.id, targetId)}
                      className="fg-focus-ring h-8 shrink-0 rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[11px] font-semibold text-ink-primary hover:bg-hover disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Assign
                    </button>
                  </>
                )}

                {route.status === 'Assigned' && route.assignedVehicleId && (
                  <button
                    type="button"
                    onClick={() => onStartRoute(route.id)}
                    className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] bg-action px-2.5 text-[11px] font-semibold text-on-action hover:bg-action-hover"
                  >
                    <Play size={11} weight="fill" aria-hidden="true" />
                    <span>Start</span>
                  </button>
                )}

                {route.status === 'In Progress' && (
                  <button
                    type="button"
                    onClick={() => onCompleteRoute(route.id)}
                    className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-emerald-border bg-emerald-tint px-2.5 text-[11px] font-semibold text-emerald-accent hover:bg-hover"
                  >
                    <CheckCircle size={12} aria-hidden="true" />
                    <span>Complete</span>
                  </button>
                )}
              </div>

              {route.status === 'Unassigned' && vehicleOptions.length === 0 && (
                <p className="mt-2 text-[10px] text-ink-muted">
                  No available units. Close a route or return a unit from
                  maintenance to assign.
                </p>
              )}
            </article>
          );
        })}
      </div>

      <section className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle
              size={18}
              className="text-emerald-accent"
              aria-hidden="true"
            />
            <h2 className="text-[16px] font-semibold text-ink-primary">
              Completed Route Log
            </h2>
          </div>
          <span className="font-mono text-[11px] text-ink-muted">
            {completedRoutes.length} route
            {completedRoutes.length === 1 ? '' : 's'} closed
          </span>
        </div>

        {completedRoutes.length === 0 ? (
          <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated px-3 py-4 text-[12px] text-ink-muted">
            No routes completed in this shift yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-md)] border border-subtle">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-subtle bg-elevated font-mono text-[10px] text-ink-muted uppercase">
                <tr>
                  <th className="px-3.5 py-2.5">Route</th>
                  <th className="px-3.5 py-2.5">Area</th>
                  <th className="px-3.5 py-2.5">Started</th>
                  <th className="px-3.5 py-2.5">Closed</th>
                  <th className="px-3.5 py-2.5 text-right">Distance</th>
                  <th className="px-3.5 py-2.5 text-right">Salt Used</th>
                  <th className="px-3.5 py-2.5 text-right">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {completedRoutes.map((route) => (
                  <tr
                    key={route.id}
                    onClick={() => onSelectRoute(route.id)}
                    className="cursor-pointer transition-colors hover:bg-hover"
                  >
                    <td className="px-3.5 py-2.5">
                      <span className="block font-mono text-[11px] text-ink-primary">
                        {route.code}
                      </span>
                      <span className="block text-[10px] text-ink-muted">
                        {route.name}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-[11px] text-ink-secondary">
                      {route.area}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} aria-hidden="true" />
                        {route.startedAtEst ?? '—'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-ink-secondary">
                      {route.closedAtEst ?? '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-ink-primary">
                      <span className="inline-flex items-center gap-1">
                        <Path size={11} aria-hidden="true" />
                        {route.completedKm.toFixed(1)} km
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-[11px] text-ink-secondary">
                      {route.saltUsedT.toFixed(2)} t
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <span className="font-mono text-[11px] font-semibold text-status-nominal">
                        {progressOf(route)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
