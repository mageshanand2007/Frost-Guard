import {
  Broadcast,
  MapTrifold,
  Pause,
  Play,
} from '@phosphor-icons/react';
import { TorontoLeafletMap } from '@/components/corridor/TorontoLeafletMap';
import {
  CRITICAL_INFRASTRUCTURE,
  TORONTO_CORRIDORS,
} from '@/data/corridorMonitoringData';
import { FLEET_STATUS_ORDER, FLEET_STATUS_VISUALS } from '@/services/fleetPresentation';
import type { MapLayerVisibility } from '@/types/corridor';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';
import type { ThemeMode } from '@/types/shell';

interface FleetLiveMapPanelProps {
  theme: ThemeMode;
  vehicles: FleetVehicle[];
  routes: FleetRoute[];
  layers: MapLayerVisibility;
  selectedVehicleId: string | null;
  selectedRouteId: string | null;
  simulating: boolean;
  lastTickEst: string | null;
  onSelectVehicle: (id: string) => void;
  onSelectRoute: (id: string) => void;
  onToggleSimulation: () => void;
  onToggleLayer: (key: keyof MapLayerVisibility) => void;
}

const NOOP = () => undefined;

const MAP_LAYERS: { key: keyof MapLayerVisibility; label: string }[] = [
  { key: 'corridors', label: 'Corridors' },
  { key: 'vehicles', label: 'Vehicles' },
  { key: 'routes', label: 'Routes' },
  { key: 'infrastructure', label: 'Infrastructure' },
];

export function FleetLiveMapPanel({
  theme,
  vehicles,
  routes,
  layers,
  selectedVehicleId,
  selectedRouteId,
  simulating,
  lastTickEst,
  onSelectVehicle,
  onSelectRoute,
  onToggleSimulation,
  onToggleLayer,
}: FleetLiveMapPanelProps) {
  return (
    <section
      aria-labelledby="fleet-live-map-heading"
      className="fg-glass-card flex h-full flex-col gap-3 rounded-[var(--radius-lg)] p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-border bg-emerald-tint text-emerald-accent">
            <MapTrifold size={20} weight="duotone" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="fleet-live-map-heading"
              className="text-[16px] leading-5 font-semibold text-ink-primary"
            >
              Live Fleet Map
            </h2>
            <p className="text-[11px] text-ink-muted">
              Snowplows, salt trucks, brine tankers and maintenance units across
              Toronto
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-sev-advisory-border bg-sev-advisory-bg px-2.5 font-mono text-[10px] font-semibold text-ice">
            <Broadcast size={11} aria-hidden="true" />
            SIMULATED GPS · 60×
          </span>
          <button
            type="button"
            onClick={onToggleSimulation}
            aria-pressed={simulating}
            className={`fg-focus-ring inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-semibold transition-colors ${
              simulating
                ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                : 'border-strong bg-elevated text-ink-secondary hover:bg-hover'
            }`}
          >
            {simulating ? (
              <Pause size={11} weight="fill" aria-hidden="true" />
            ) : (
              <Play size={11} weight="fill" aria-hidden="true" />
            )}
            <span>{simulating ? 'Pause feed' : 'Resume feed'}</span>
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Fleet map layer visibility"
        className="flex flex-wrap items-center gap-1.5"
      >
        {MAP_LAYERS.map((layer) => {
          const active = layers[layer.key];
          return (
            <button
              key={layer.key}
              type="button"
              onClick={() => onToggleLayer(layer.key)}
              aria-pressed={active}
              className={`fg-focus-ring inline-flex h-7 items-center rounded-[var(--radius-xs)] border px-2 text-[10px] font-medium transition-colors ${
                active
                  ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                  : 'border-subtle bg-elevated text-ink-muted hover:text-ink-primary'
              }`}
            >
              {layer.label}
            </button>
          );
        })}
        <span className="ml-auto font-mono text-[10px] text-ink-muted">
          {vehicles.length} mapped · {lastTickEst ? `sync ${lastTickEst}` : 'waiting for ping'}
        </span>
      </div>

      <TorontoLeafletMap
        theme={theme}
        corridors={TORONTO_CORRIDORS}
        zones={[]}
        infrastructure={CRITICAL_INFRASTRUCTURE}
        incidents={[]}
        fleet={[]}
        fleetPositions={[]}
        vehicles={vehicles}
        routes={routes}
        layers={layers}
        selectedCorridorId={null}
        selectedZoneId={null}
        selectedIncidentId={null}
        selectedVehicleId={selectedVehicleId}
        selectedRouteId={selectedRouteId}
        onSelectCorridor={NOOP}
        onSelectZone={NOOP}
        onSelectIncident={NOOP}
        onSelectVehicle={onSelectVehicle}
        onSelectRoute={onSelectRoute}
        heightClass="h-[360px] sm:h-[420px] lg:h-[460px]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          {FLEET_STATUS_ORDER.map((status) => {
            const visual = FLEET_STATUS_VISUALS[status];
            const count = vehicles.filter(
              (vehicle) => vehicle.status === status,
            ).length;
            return (
              <span
                key={status}
                className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary"
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{ backgroundColor: visual.hex }}
                />
                <span>{status}</span>
                <span className="font-mono text-[10px] text-ink-muted">
                  {count}
                </span>
              </span>
            );
          })}
        </div>
        <span className="font-mono text-[10px] text-sev-advisory">
          Simulated movement — not live GPS
        </span>
      </div>
    </section>
  );
}
