import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  CheckCircle,
  Clock,
  Database,
  Drop,
  GasPump,
  Gauge,
  MapPin,
  Path,
  PencilSimple,
  Play,
  ShieldCheck,
  Snowflake,
  Trash,
  Truck,
  User,
  Warning,
  Wrench,
} from '@phosphor-icons/react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  clampPct,
  getFluidBarColor,
  getHealthBarColor,
  getVehicleStatusVariant,
} from '@/services/fleetPresentation';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';

interface VehicleDetailPanelProps {
  vehicle: FleetVehicle | null;
  route: FleetRoute | null;
  assignableRoutes: FleetRoute[];
  onAssignRoute: (routeId: string, vehicleId: string) => void;
  onStartRoute: (routeId: string) => void;
  onCompleteRoute: (routeId: string) => void;
  onScheduleService: (vehicleId: string) => void;
  onCompleteService: (vehicleId: string) => void;
  /** Opens the edit form for this unit. Omit to hide the action. */
  onEdit?: (vehicle: FleetVehicle) => void;
  /** Removes this unit from the shared roster. Omit to hide the action. */
  onDelete?: (vehicleId: string) => void;
}

function MetricCard({
  label,
  value,
  icon,
  barPct,
  barColor,
  detail,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  barPct?: number;
  barColor?: string;
  detail?: string;
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
      <div className="flex items-center gap-1.5 text-[10px] text-ink-muted">
        {icon}
        <span>{label}</span>
      </div>
      <div className="fg-tabular mt-1 font-mono text-[15px] font-semibold text-ink-primary">
        {value}
      </div>
      {barPct !== undefined && barColor && (
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-frame">
          <div
            className="h-full rounded-full"
            style={{ width: `${clampPct(barPct)}%`, backgroundColor: barColor }}
          />
        </div>
      )}
      {detail && <div className="mt-1 text-[10px] text-ink-muted">{detail}</div>}
    </div>
  );
}

export function VehicleDetailPanel({
  vehicle,
  route,
  assignableRoutes,
  onAssignRoute,
  onStartRoute,
  onCompleteRoute,
  onScheduleService,
  onCompleteService,
  onEdit,
  onDelete,
}: VehicleDetailPanelProps) {
  const [routeChoice, setRouteChoice] = useState('');

  useEffect(() => {
    if (!vehicle) return;
    setRouteChoice(vehicle.assignedRouteId ?? assignableRoutes[0]?.id ?? '');
    // Reset only when a different unit is selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle?.id]);

  if (!vehicle) {
    return (
      <aside
        aria-label="Selected fleet vehicle profile"
        className="fg-glass-card flex h-full min-h-[320px] flex-col items-center justify-center rounded-[var(--radius-lg)] p-6 text-center"
      >
        <Truck size={30} className="mb-2 text-ink-muted" aria-hidden="true" />
        <p className="text-[14px] font-semibold text-ink-primary">
          No vehicle selected
        </p>
        <p className="mt-1 text-[12px] text-ink-muted">
          Choose a unit from the map or roster to inspect its profile, route and
          maintenance state.
        </p>
      </aside>
    );
  }

  const routeProgress = route
    ? Math.round((route.completedKm / Math.max(route.totalKm, 0.1)) * 100)
    : 0;
  const canAssign =
    vehicle.status !== 'Offline' && vehicle.status !== 'Maintenance';
  const assignTarget = assignableRoutes.find(
    (candidate) => candidate.id === routeChoice,
  );

  return (
    <aside
      aria-label="Selected fleet vehicle profile"
      className="fg-glass-card flex h-full flex-col gap-3.5 rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              {vehicle.id} · {vehicle.area}
            </span>
            <StatusBadge
              variant={getVehicleStatusVariant(vehicle.status)}
              code={vehicle.status.toUpperCase()}
              label={`${vehicle.telemetry.speedKmh} km/h`}
            />
          </div>
          <h2 className="mt-1 text-[18px] leading-6 font-semibold text-ink-primary">
            {vehicle.callSign}
          </h2>
          <p className="mt-0.5 text-[12px] text-ink-secondary">
            {vehicle.type} · {vehicle.bodyModel} · {vehicle.year}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-ink-muted">
            Plate {vehicle.plate} · {vehicle.depot}
          </p>
        </div>
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-emerald-border bg-emerald-tint text-emerald-accent">
          <Truck size={22} weight="duotone" aria-hidden="true" />
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 text-ink-secondary">
          <User size={13} className="text-ink-muted" aria-hidden="true" />
          <span className="truncate">Operator: {vehicle.operator}</span>
        </div>
        <div className="flex items-center gap-1.5 text-ink-secondary">
          <MapPin size={13} className="text-ink-muted" aria-hidden="true" />
          <span className="truncate">
            {vehicle.telemetry.lat.toFixed(4)}, {vehicle.telemetry.lng.toFixed(4)}
          </span>
        </div>
      </div>

      <div className="rounded-[var(--radius-sm)] border border-sev-advisory-border bg-sev-advisory-bg px-3 py-2 text-[10px] text-ice">
        <div className="flex items-center gap-1.5 font-mono font-semibold uppercase">
          <Database size={12} aria-hidden="true" />
          <span>Simulated AVL feed</span>
        </div>
        <div className="mt-0.5 text-ink-secondary">
          GPS position, speed and consumption values are simulated and saved to Supabase. Last
          ping {vehicle.telemetry.lastPingEst}. Real GPS/backend integration point:
          telemetry service.
        </div>
      </div>

      {/* Assigned route */}
      <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Assigned Route
          </span>
          <span className="font-mono text-[10px] text-ink-muted">
            {route ? route.status.toUpperCase() : 'NONE'}
          </span>
        </div>

        {route ? (
          <>
            <div className="mt-1 text-[13px] font-semibold text-ink-primary">
              {route.code} · {route.name}
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-ink-muted">
              <span>
                {route.completedKm.toFixed(1)} / {route.totalKm.toFixed(1)} km
              </span>
              <span>{routeProgress}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-frame">
              <div
                className="h-full rounded-full bg-emerald-accent"
                style={{ width: `${routeProgress}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {route.status === 'Assigned' && (
                <button
                  type="button"
                  onClick={() => onStartRoute(route.id)}
                  className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] bg-action px-3 text-[11px] font-semibold text-on-action hover:bg-action-hover"
                >
                  <Play size={12} weight="fill" aria-hidden="true" />
                  <span>Start Route</span>
                </button>
              )}
              {route.status === 'In Progress' && (
                <button
                  type="button"
                  onClick={() => onCompleteRoute(route.id)}
                  className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-emerald-border bg-emerald-tint px-3 text-[11px] font-semibold text-emerald-accent hover:bg-hover"
                >
                  <CheckCircle size={13} aria-hidden="true" />
                  <span>Complete Route</span>
                </button>
              )}
              {route.status === 'Completed' && (
                <span className="text-[11px] text-ink-muted">
                  Closed {route.closedAtEst ?? '—'} · {route.saltUsedT.toFixed(2)} t salt
                </span>
              )}
            </div>
          </>
        ) : (
          <p className="mt-1 text-[12px] text-ink-muted">
            No route currently assigned to this unit.
          </p>
        )}

        {canAssign && assignableRoutes.length > 0 && (
          <div className="mt-2.5 flex flex-col gap-1.5 border-t border-subtle pt-2.5 sm:flex-row">
            <select
              value={routeChoice}
              onChange={(event) => setRouteChoice(event.target.value)}
              aria-label={`Assign a route to ${vehicle.callSign}`}
              className="fg-focus-ring h-8 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-strong bg-surface-solid px-2 text-[11px] text-ink-primary"
            >
              {assignableRoutes.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.code} · {candidate.name} ({candidate.status})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!assignTarget || assignTarget.id === vehicle.assignedRouteId}
              onClick={() =>
                assignTarget && onAssignRoute(assignTarget.id, vehicle.id)
              }
              className="fg-focus-ring h-8 shrink-0 rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-[11px] font-semibold text-ink-primary hover:bg-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              Assign Route
            </button>
          </div>
        )}
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-2">
        <MetricCard
          label="Fuel"
          value={`${vehicle.fuelPct}%`}
          icon={<GasPump size={12} aria-hidden="true" />}
          barPct={vehicle.fuelPct}
          barColor={getFluidBarColor(vehicle.fuelPct)}
          detail="Diesel tank"
        />
        <MetricCard
          label="Salt Load"
          value={`${vehicle.saltLoadPct}%`}
          icon={<Drop size={12} aria-hidden="true" />}
          barPct={vehicle.saltLoadPct}
          barColor={getFluidBarColor(vehicle.saltLoadPct)}
          detail={`${vehicle.saltCapacityT.toFixed(1)} t capacity`}
        />
        <MetricCard
          label="Vehicle Health"
          value={`${vehicle.healthPct}%`}
          icon={<ShieldCheck size={12} aria-hidden="true" />}
          barPct={vehicle.healthPct}
          barColor={getHealthBarColor(vehicle.healthPct)}
          detail={`${vehicle.maintenance.openWorkOrders.length} open work order(s)`}
        />
        <MetricCard
          label="Simulated Speed"
          value={`${Math.round(vehicle.telemetry.speedKmh)} km/h`}
          icon={<Gauge size={12} aria-hidden="true" />}
          detail={`Heading ${vehicle.telemetry.headingDeg}°`}
        />
        <MetricCard
          label="Odometer"
          value={`${vehicle.odometerKm.toLocaleString()} km`}
          icon={<Truck size={12} aria-hidden="true" />}
          detail={`${vehicle.engineHours.toLocaleString()} engine hours`}
        />
        <MetricCard
          label="Distance Today"
          value={`${vehicle.distanceTodayKm.toFixed(1)} km`}
          icon={<Path size={12} aria-hidden="true" />}
          detail={`${vehicle.saltUsedTodayT.toFixed(2)} t salt applied`}
        />
      </div>

      {/* Maintenance */}
      <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            <Wrench size={12} aria-hidden="true" />
            <span>Maintenance</span>
          </span>
          <span className="font-mono text-[10px] text-ink-muted">
            Next {vehicle.maintenance.nextServiceEst}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
          <span>
            Last service {vehicle.maintenance.lastServiceEst} at{' '}
            {vehicle.maintenance.lastServiceKm.toLocaleString()} km
          </span>
          <span className="font-mono text-ink-primary">
            Due at {vehicle.maintenance.nextServiceKm.toLocaleString()} km
          </span>
        </div>

        {vehicle.maintenance.openWorkOrders.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-1">
            {vehicle.maintenance.openWorkOrders.map((order) => (
              <li
                key={order}
                className="flex items-start gap-1.5 text-[11px] text-sev-high"
              >
                <Warning size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{order}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-status-nominal">
            <CheckCircle size={12} aria-hidden="true" />
            <span>No open work orders.</span>
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {vehicle.status !== 'Maintenance' && (
            <button
              type="button"
              onClick={() => onScheduleService(vehicle.id)}
              className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-strong bg-surface-solid px-3 text-[11px] font-medium text-ink-primary hover:bg-hover"
            >
              <Clock size={12} aria-hidden="true" />
              <span>Schedule Service</span>
            </button>
          )}
          {vehicle.status === 'Maintenance' && (
            <button
              type="button"
              onClick={() => onCompleteService(vehicle.id)}
              className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] bg-action px-3 text-[11px] font-semibold text-on-action hover:bg-action-hover"
            >
              <CheckCircle size={12} aria-hidden="true" />
              <span>Log Service Complete</span>
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(vehicle)}
              className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-strong bg-surface-solid px-3 text-[11px] font-medium text-ink-primary hover:bg-hover"
            >
              <PencilSimple size={12} aria-hidden="true" />
              <span>Edit Unit</span>
            </button>
          )}
          {onDelete && vehicle.status !== 'Active' && (
            <button
              type="button"
              onClick={() => onDelete(vehicle.id)}
              className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-sev-critical-border bg-surface-solid px-3 text-[11px] font-medium text-sev-critical hover:bg-hover"
            >
              <Trash size={12} aria-hidden="true" />
              <span>Remove Unit</span>
            </button>
          )}
          {vehicle.type === 'Snowplow' && (
            <span className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] px-1 text-[10px] text-ink-muted">
              <Snowflake size={11} aria-hidden="true" />
              Winter package installed
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}
