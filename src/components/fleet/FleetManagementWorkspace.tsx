import { useState } from 'react';
import type { ComponentType } from 'react';
import {
  Broadcast,
  ChartBar,
  Database,
  Pause,
  Path,
  Play,
  Plus,
  Truck,
  Wrench,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import { FleetAnalyticsPanel } from '@/components/fleet/FleetAnalyticsPanel';
import { FleetFilterBar } from '@/components/fleet/FleetFilterBar';
import { FleetKpiStrip } from '@/components/fleet/FleetKpiStrip';
import { FleetLiveMapPanel } from '@/components/fleet/FleetLiveMapPanel';
import { FleetRoster } from '@/components/fleet/FleetRoster';
import { MaintenancePanel } from '@/components/fleet/MaintenancePanel';
import { RouteBoard } from '@/components/fleet/RouteBoard';
import { RouteFormModal } from '@/components/fleet/RouteFormModal';
import { VehicleDetailPanel } from '@/components/fleet/VehicleDetailPanel';
import { VehicleRegistrationModal } from '@/components/fleet/VehicleRegistrationModal';
import { useOperationalData } from '@/data/OperationalDataProvider';
import { useFleetManagement } from '@/hooks/useFleetManagement';
import { FLEET_STATUS_ORDER } from '@/services/fleetPresentation';
import type { MapLayerVisibility } from '@/types/corridor';
import type { FleetVehicle, FleetVehicleStatus } from '@/types/fleet';
import type { ThemeMode } from '@/types/shell';

type FleetTab = 'live' | 'routes' | 'analytics' | 'maintenance';

interface FleetManagementWorkspaceProps {
  theme: ThemeMode;
}

const FLEET_TABS: { id: FleetTab; label: string; Icon: ComponentType<IconProps> }[] =
  [
    { id: 'live', label: 'Live Operations', Icon: Broadcast },
    { id: 'routes', label: 'Routes', Icon: Path },
    { id: 'analytics', label: 'Performance', Icon: ChartBar },
    { id: 'maintenance', label: 'Maintenance', Icon: Wrench },
  ];

const INITIAL_FLEET_LAYERS: MapLayerVisibility = {
  corridors: true,
  riskZones: false,
  snowIceAreas: false,
  infrastructure: true,
  incidents: false,
  fleet: false,
  vehicles: true,
  routes: true,
};

export function FleetManagementWorkspace({
  theme,
}: FleetManagementWorkspaceProps) {
  const fleet = useFleetManagement();
  const { corridors } = useOperationalData();
  const [tab, setTab] = useState<FleetTab>('live');
  const [vehicleFormOpen, setVehicleFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<FleetVehicle | null>(null);
  // Bumped on every open so the form remounts with fresh values.
  const [formSession, setFormSession] = useState(0);
  const [routeFormOpen, setRouteFormOpen] = useState(false);

  const openRegisterForm = () => {
    setEditingVehicle(null);
    setFormSession((n) => n + 1);
    setVehicleFormOpen(true);
  };

  const openEditForm = (vehicle: FleetVehicle) => {
    setEditingVehicle(vehicle);
    setFormSession((n) => n + 1);
    setVehicleFormOpen(true);
  };

  const requestRemove = (vehicleId: string) => {
    const vehicle = fleet.vehicles.find((candidate) => candidate.id === vehicleId);
    const label = vehicle?.callSign ?? vehicleId;
    if (window.confirm(`Remove ${label} from the fleet roster? Its assigned routes will be released.`)) {
      fleet.deleteVehicle(vehicleId);
    }
  };
  const [layers, setLayers] = useState<MapLayerVisibility>(INITIAL_FLEET_LAYERS);

  const toggleLayer = (key: keyof MapLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const statusCounts: Record<FleetVehicleStatus, number> = {
    Active: 0,
    Available: 0,
    Maintenance: 0,
    Offline: 0,
  };
  fleet.vehicles.forEach((vehicle) => {
    statusCounts[vehicle.status] += 1;
  });

  const assignableRoutes = fleet.routes.filter(
    (route) => route.status === 'Assigned' || route.status === 'Unassigned',
  );

  return (
    <div className="flex flex-col gap-3.5">
      {/* Module header */}
      <section className="fg-glass-card rounded-[var(--radius-lg)] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-emerald-border bg-emerald-tint text-emerald-accent">
              <Truck size={22} weight="duotone" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[18px] leading-6 font-semibold text-ink-primary">
                Snowplow &amp; Salt Fleet Management
              </h1>
              <p className="text-[12px] text-ink-muted">
                Toronto winter fleet operations, route dispatch, simulated GPS
                tracking and performance analytics
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-sev-advisory-border bg-sev-advisory-bg px-2.5 font-mono text-[10px] font-semibold text-ice">
              <Broadcast size={11} aria-hidden="true" />
              SIMULATED AVL
            </span>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-subtle bg-elevated px-2.5 font-mono text-[10px] text-ink-secondary">
              <Database size={11} aria-hidden="true" />
              {fleet.source === 'supabase' ? 'Saved to Supabase' : 'Offline seed (not saved)'}
            </span>
            <button
              type="button"
              onClick={openRegisterForm}
              className="fg-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] bg-action px-3.5 text-[12px] font-semibold text-on-action hover:bg-action-hover"
            >
              <Plus size={14} weight="bold" aria-hidden="true" />
              <span>Register Vehicle</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-sev-advisory-border bg-sev-advisory-bg px-3 py-2">
          <div className="flex min-w-0 items-start gap-2 text-[11px]">
            <Broadcast
              size={14}
              className="mt-0.5 shrink-0 text-ice"
              aria-hidden="true"
            />
            <span className="text-ink-secondary">
              <strong className="text-ink-primary">Simulated GPS feed:</strong>{' '}
              positions advance every 2&nbsp;s at 60× speed along assigned routes.
              Movement, salt burn and fuel burn are generated by the simulator and
              saved as SIMULATED history — not live vehicle telemetry.
            </span>
          </div>
          <button
            type="button"
            onClick={() => fleet.setSimulating(!fleet.simulating)}
            aria-pressed={fleet.simulating}
            className={`fg-focus-ring inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-semibold ${
              fleet.simulating
                ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                : 'border-strong bg-elevated text-ink-secondary hover:bg-hover'
            }`}
          >
            {fleet.simulating ? (
              <Pause size={10} weight="fill" aria-hidden="true" />
            ) : (
              <Play size={10} weight="fill" aria-hidden="true" />
            )}
            <span>
              {fleet.simulating
                ? `Pause feed${fleet.lastTickEst ? ` · ${fleet.lastTickEst}` : ''}`
                : 'Resume feed'}
            </span>
          </button>
        </div>
      </section>

      {fleet.loading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-[var(--radius-md)] border border-subtle bg-elevated px-4 py-2 text-[12px] text-ink-secondary"
        >
          <Database size={13} aria-hidden="true" />
          <span>Loading fleet records from Supabase…</span>
        </div>
      )}

      {!fleet.loading && fleet.dataError && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-sev-advisory-border bg-sev-advisory-bg px-4 py-2 text-[12px] text-ink-secondary"
        >
          <strong className="text-ink-primary">Data notice:</strong> {fleet.dataError}
        </div>
      )}

      {!fleet.loading && fleet.vehicles.length === 0 && (
        <div className="fg-glass-card flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] p-4">
          <div>
            <p className="text-[14px] font-semibold text-ink-primary">No fleet units registered</p>
            <p className="text-[12px] text-ink-muted">
              Register a snowplow or salt truck to start building the shift roster.
            </p>
          </div>
          <button
            type="button"
            onClick={openRegisterForm}
            className="fg-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] bg-action px-3.5 text-[12px] font-semibold text-on-action hover:bg-action-hover"
          >
            <Plus size={14} weight="bold" aria-hidden="true" />
            <span>Register first unit</span>
          </button>
        </div>
      )}

      {fleet.actionMessage && (
        <div
          role={fleet.actionIsError ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-center justify-between gap-3 rounded-[var(--radius-md)] border px-4 py-2 text-[12px] font-medium text-ink-primary ${
            fleet.actionIsError
              ? 'border-sev-critical-border bg-sev-critical-bg'
              : 'border-emerald-border bg-emerald-tint'
          }`}
        >
          <span>{fleet.actionMessage}</span>
          <button
            type="button"
            onClick={fleet.dismissActionMessage}
            className="fg-focus-ring shrink-0 rounded-[var(--radius-xs)] font-mono text-[11px] text-emerald-accent hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <FleetKpiStrip summary={fleet.summary} />

      <FleetFilterBar
        filters={fleet.filters}
        activeFilterCount={fleet.activeFilterCount}
        statusCounts={statusCounts}
        shownCount={fleet.filteredVehicles.length}
        totalCount={fleet.vehicles.length}
        onToggleStatus={fleet.toggleStatus}
        onToggleType={fleet.toggleType}
        onAreaChange={fleet.setArea}
        onSearchChange={fleet.setSearchQuery}
        onReset={fleet.resetFilters}
      />

      {/* Tab navigation */}
      <div
        role="tablist"
        aria-label="Fleet management views"
        className="flex flex-wrap items-center gap-1.5"
      >
        {FLEET_TABS.map((tabItem) => {
          const active = tab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(tabItem.id)}
              className={`fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium transition-colors ${
                active
                  ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                  : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
              }`}
            >
              <tabItem.Icon size={14} aria-hidden="true" />
              <span>{tabItem.label}</span>
            </button>
          );
        })}
        <span className="ml-auto hidden font-mono text-[10px] text-ink-muted sm:inline">
          {FLEET_STATUS_ORDER.map(
            (status) => `${status} ${statusCounts[status]}`,
          ).join(' · ')}
        </span>
      </div>

      {tab === 'live' && (
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7">
              <FleetLiveMapPanel
                theme={theme}
                vehicles={fleet.filteredVehicles}
                routes={fleet.routes}
                layers={layers}
                selectedVehicleId={fleet.selectedVehicle?.id ?? null}
                selectedRouteId={fleet.selectedRoute?.id ?? null}
                simulating={fleet.simulating}
                lastTickEst={fleet.lastTickEst}
                onSelectVehicle={fleet.selectVehicle}
                onSelectRoute={fleet.selectRoute}
                onToggleSimulation={() =>
                  fleet.setSimulating(!fleet.simulating)
                }
                onToggleLayer={toggleLayer}
              />
            </div>
            <div className="lg:col-span-5">
              <VehicleDetailPanel
                vehicle={fleet.selectedVehicle}
                route={fleet.selectedRoute}
                assignableRoutes={assignableRoutes}
                onAssignRoute={fleet.assignRoute}
                onStartRoute={fleet.startRoute}
                onCompleteRoute={fleet.completeRoute}
                onScheduleService={fleet.scheduleService}
                onCompleteService={fleet.completeService}
                onEdit={openEditForm}
                onDelete={requestRemove}
              />
            </div>
          </div>

          <FleetRoster
            vehicles={fleet.filteredVehicles}
            routes={fleet.routes}
            selectedVehicleId={fleet.selectedVehicle?.id ?? null}
            onSelectVehicle={fleet.selectVehicle}
          />
        </div>
      )}

      {tab === 'routes' && (
        <RouteBoard
          routes={fleet.routes}
          vehicles={fleet.vehicles}
          selectedRouteId={fleet.selectedRoute?.id ?? null}
          onSelectRoute={fleet.selectRoute}
          onAssignRoute={fleet.assignRoute}
          onStartRoute={fleet.startRoute}
          onCompleteRoute={fleet.completeRoute}
          onCreateRoute={() => setRouteFormOpen(true)}
        />
      )}

      {tab === 'analytics' && (
        <FleetAnalyticsPanel
          summary={fleet.summary}
          performance={fleet.performance}
          vehicles={fleet.vehicles}
          routes={fleet.routes}
        />
      )}

      {tab === 'maintenance' && (
        <MaintenancePanel
          vehicles={fleet.maintenanceQueue}
          summary={fleet.summary}
          onSelectVehicle={fleet.selectVehicle}
          onScheduleService={fleet.scheduleService}
          onCompleteService={fleet.completeService}
        />
      )}

      <VehicleRegistrationModal
        key={formSession}
        open={vehicleFormOpen}
        onClose={() => setVehicleFormOpen(false)}
        onRegister={fleet.registerVehicle}
        editing={editingVehicle}
        onUpdate={fleet.updateVehicle}
      />

      <RouteFormModal
        open={routeFormOpen}
        onClose={() => setRouteFormOpen(false)}
        corridors={corridors}
        onCreate={fleet.createRoute}
      />
    </div>
  );
}
