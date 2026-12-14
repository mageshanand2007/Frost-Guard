import { useOperationalData } from '@/data/OperationalDataProvider';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  MapTrifold,
  Pause,
  Play,
  Snowflake,
  Truck,
  Warning,
} from '@phosphor-icons/react';
import { TorontoRiskMapCard } from '@/components/dashboard/TorontoRiskMapCard';
import { useFleetManagement } from '@/hooks/useFleetManagement';
import { FLEET_STATUS_VISUALS } from '@/services/fleetPresentation';
import type { MapLayerVisibility } from '@/types/corridor';
import type {
  FleetUnit,
  RiskLevel,
  ThemeMode,
  WinterIncident,
  WorkspaceViewId,
} from '@/types/shell';

interface LiveMapPageProps {
  theme: ThemeMode;
  incidents: WinterIncident[];
  fleet: FleetUnit[];
  selectedIncidentId: string | null;
  onSelectIncident: (incident: WinterIncident) => void;
  onOpenCorridorMonitor: () => void;
  onNavigate: (view: WorkspaceViewId) => void;
}

const LAYER_OPTIONS: { key: keyof MapLayerVisibility; label: string }[] = [
  { key: 'corridors', label: 'Corridors' },
  { key: 'riskZones', label: 'Risk Zones' },
  { key: 'snowIceAreas', label: 'Snow & Ice' },
  { key: 'incidents', label: 'Incidents' },
  { key: 'fleet', label: 'Dispatch Units' },
  { key: 'vehicles', label: 'Fleet GPS' },
  { key: 'routes', label: 'Routes' },
  { key: 'infrastructure', label: 'Infrastructure' },
];

const INITIAL_LAYERS: MapLayerVisibility = {
  corridors: true,
  riskZones: true,
  snowIceAreas: true,
  infrastructure: true,
  incidents: true,
  fleet: true,
  vehicles: true,
  routes: true,
};

const BADGE_STYLES: Record<RiskLevel, string> = {
  Low: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
  Moderate: 'bg-sev-high-bg border-sev-high-border text-sev-high',
  High: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
  Critical: 'bg-sev-critical-solid border-sev-critical-solid text-white',
};

export function LiveMapPage({
  theme,
  incidents,
  fleet,
  selectedIncidentId,
  onSelectIncident,
  onOpenCorridorMonitor,
  onNavigate,
}: LiveMapPageProps) {
  const ops = useOperationalData();
  const fleetOps = useFleetManagement();
  const [layers, setLayers] = useState<MapLayerVisibility>(INITIAL_LAYERS);

  const openIncidents = useMemo(
    () => incidents.filter((inc) => inc.status !== 'Contained'),
    [incidents],
  );
  const activeVehicles = useMemo(
    () => fleetOps.vehicles.filter((v) => v.status === 'Active'),
    [fleetOps.vehicles],
  );
  const highRiskCorridors = ops.corridors.filter(
    (c) => c.riskLevel === 'High' || c.riskLevel === 'Critical',
  ).length;

  const toggleLayer = (key: keyof MapLayerVisibility) =>
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  const stats = [
    { label: 'Open incidents', value: openIncidents.length, tile: 'fg-tile-orange', Icon: Warning },
    { label: 'Vehicles active', value: `${activeVehicles.length}/${fleetOps.vehicles.length}`, tile: 'fg-tile-green', Icon: Truck },
    { label: 'High-risk corridors', value: highRiskCorridors, tile: 'fg-tile-purple', Icon: Snowflake },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Page header */}
      <section
        aria-labelledby="live-map-heading"
        className="fg-glass-card flex flex-col gap-4 rounded-[var(--radius-xl)] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex items-center gap-3.5">
          <span className="fg-tile fg-tile-blue h-12 w-12 shrink-0">
            <MapTrifold size={24} weight="fill" aria-hidden="true" />
          </span>
          <div>
            <h1
              id="live-map-heading"
              className="fg-heading text-[22px] leading-7 font-extrabold tracking-[-0.02em]"
            >
              Live Map
            </h1>
            <p className="text-[12px] text-ink-muted">
              Toronto corridor risk, incidents and fleet positions · OpenStreetMap
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {stats.map(({ label, value, tile, Icon }) => (
            <div
              key={label}
              className="fg-chip flex items-center gap-2.5 rounded-[var(--radius-md)] py-1.5 pr-3.5 pl-1.5"
            >
              <span className={`fg-tile ${tile} h-8 w-8 rounded-[10px]`}>
                <Icon size={16} weight="fill" aria-hidden="true" />
              </span>
              <div>
                <div className="fg-tabular fg-heading text-[16px] leading-5 font-bold">
                  {value}
                </div>
                <div className="text-[10px] text-ink-muted">{label}</div>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => fleetOps.setSimulating(!fleetOps.simulating)}
            aria-pressed={fleetOps.simulating}
            className="fg-focus-ring fg-btn-outline inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
          >
            {fleetOps.simulating ? (
              <Pause size={14} weight="fill" aria-hidden="true" />
            ) : (
              <Play size={14} weight="fill" aria-hidden="true" />
            )}
            <span>{fleetOps.simulating ? 'Pause GPS sim' : 'Resume GPS sim'}</span>
          </button>
        </div>
      </section>

      {/* Layer toggles */}
      <div
        role="group"
        aria-label="Map layers"
        className="flex flex-wrap items-center gap-2"
      >
        <span className="mr-1 font-mono text-[11px] font-semibold tracking-[0.06em] text-ink-muted uppercase">
          Layers
        </span>
        {LAYER_OPTIONS.map(({ key, label }) => {
          const on = layers[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleLayer(key)}
              aria-pressed={on}
              className={`fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors ${
                on
                  ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                  : 'fg-chip text-ink-muted hover:text-ink-primary'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-emerald-accent' : 'bg-strong'}`}
              />
              {label}
            </button>
          );
        })}
        <span className="ml-auto font-mono text-[10px] text-ink-muted">
          {fleetOps.simulating ? 'SIMULATED GPS' : 'GPS PAUSED'}
          {fleetOps.lastTickEst ? ` · ${fleetOps.lastTickEst}` : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Map */}
        <div className="lg:col-span-8 xl:col-span-9">
          <TorontoRiskMapCard
            theme={theme}
            incidents={incidents}
            fleet={fleet}
            selectedIncidentId={selectedIncidentId}
            onSelectIncident={onSelectIncident}
            onOpenCorridorMonitor={onOpenCorridorMonitor}
            layers={layers}
            title="Toronto Live Operations"
            subtitle="GTA corridors, incidents & fleet"
            vehicles={fleetOps.vehicles}
            routes={fleetOps.routes}
            selectedVehicleId={fleetOps.selectedVehicleId}
            selectedRouteId={fleetOps.selectedRouteId}
            onSelectVehicle={fleetOps.selectVehicle}
            onSelectRoute={fleetOps.selectRoute}
            heightClass="h-[420px] sm:h-[520px] lg:h-[calc(100vh-330px)] lg:min-h-[540px]"
          />
        </div>

        {/* Side panels */}
        <aside className="flex flex-col gap-4 lg:col-span-4 xl:col-span-3">
          <section
            aria-labelledby="live-map-incidents-heading"
            className="fg-glass-card rounded-[var(--radius-lg)] p-4"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h2
                id="live-map-incidents-heading"
                className="fg-heading text-[14px] font-bold"
              >
                Open Incidents
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('incidents')}
                className="fg-focus-ring inline-flex items-center gap-1 rounded px-1 text-[11px] font-semibold text-ink-secondary hover:text-emerald-accent"
              >
                Incident log <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>
            <ul className="flex max-h-[260px] flex-col gap-1 overflow-y-auto pr-1">
              {openIncidents.map((inc) => (
                <li key={inc.id}>
                  <button
                    type="button"
                    onClick={() => onSelectIncident(inc)}
                    aria-current={inc.id === selectedIncidentId ? 'true' : undefined}
                    className={`fg-focus-ring flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-hover ${
                      inc.id === selectedIncidentId ? 'bg-selected' : ''
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-semibold text-ink-primary">
                        {inc.title}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-ink-muted">
                        {inc.corridor} · {inc.reportedAgo}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE_STYLES[inc.riskLevel]}`}
                    >
                      {inc.riskLevel}
                    </span>
                  </button>
                </li>
              ))}
              {openIncidents.length === 0 && (
                <li className="px-2 py-3 text-[12px] text-ink-muted">
                  No open incidents.
                </li>
              )}
            </ul>
          </section>

          <section
            aria-labelledby="live-map-fleet-heading"
            className="fg-glass-card rounded-[var(--radius-lg)] p-4"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h2 id="live-map-fleet-heading" className="fg-heading text-[14px] font-bold">
                Fleet on Map
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="fg-focus-ring inline-flex items-center gap-1 rounded px-1 text-[11px] font-semibold text-ink-secondary hover:text-emerald-accent"
              >
                Fleet ops <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>
            <ul className="flex max-h-[300px] flex-col gap-1 overflow-y-auto pr-1">
              {fleetOps.vehicles.map((vehicle) => {
                const visual = FLEET_STATUS_VISUALS[vehicle.status];
                const selected = vehicle.id === fleetOps.selectedVehicleId;
                return (
                  <li key={vehicle.id}>
                    <button
                      type="button"
                      onClick={() => {
                        fleetOps.selectVehicle(vehicle.id);
                        if (!layers.vehicles) toggleLayer('vehicles');
                      }}
                      aria-current={selected ? 'true' : undefined}
                      className={`fg-focus-ring flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-hover ${
                        selected ? 'bg-selected' : ''
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: visual.hex }}
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-semibold text-ink-primary">
                            {vehicle.callSign}
                          </span>
                          <span className="block truncate font-mono text-[10px] text-ink-muted">
                            {vehicle.type} · {vehicle.area}
                          </span>
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${visual.badgeClass}`}
                      >
                        {visual.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
