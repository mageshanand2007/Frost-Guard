import { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  MapTrifold,
  Pause,
  Play,
  Snowflake,
  Truck,
  Warning,
} from '@phosphor-icons/react';
import { useOperationalData, type RealtimeHealth } from '@/data/OperationalDataProvider';
import { TorontoLeafletMap } from '@/components/corridor/TorontoLeafletMap';
import { useFleetManagement } from '@/hooks/useFleetManagement';
import { SUPABASE_CONFIGURED } from '@/lib/supabase';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import {
  buildLiveMapModel,
  isHighRisk,
  isPlottableLatLng,
  type LiveMapInput,
  type RiskFilter,
} from '@/services/liveMapModel';
import { FLEET_STATUS_VISUALS } from '@/services/fleetPresentation';
import type { EntityTable } from '@/services/supabaseRepository';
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
  onOpenCorridorMonitor: (corridorId?: string) => void;
  onNavigate: (view: WorkspaceViewId) => void;
}

type LayerKey = keyof MapLayerVisibility;

const LAYER_OPTIONS: { key: LayerKey; label: string }[] = [
  { key: 'corridors', label: 'All corridors' },
  { key: 'highRiskCorridors', label: 'High-risk corridors' },
  { key: 'riskZones', label: 'Risk zones' },
  { key: 'snowIceAreas', label: 'Snow & ice' },
  { key: 'incidents', label: 'Incidents' },
  { key: 'warmingCentres', label: 'Warming centres' },
  { key: 'infrastructure', label: 'Infrastructure' },
  { key: 'fleet', label: 'Dispatch units' },
  { key: 'vehicles', label: 'Fleet (simulated)' },
  { key: 'routes', label: 'Routes' },
];

const INITIAL_LAYERS: MapLayerVisibility = {
  corridors: true,
  highRiskCorridors: false,
  riskZones: true,
  snowIceAreas: true,
  infrastructure: true,
  warmingCentres: true,
  incidents: true,
  fleet: true,
  vehicles: true,
  routes: true,
};

/** Supabase tables the Live Map reads. Each one has its own load state. */
const LIVE_TABLES: EntityTable[] = [
  'corridors',
  'risk_zones',
  'critical_infrastructure',
  'warming_centres',
  'incidents',
  'fleet_positions',
  'fleet_vehicles',
  'fleet_routes',
];

const TABLE_LABEL: Partial<Record<EntityTable, string>> = {
  corridors: 'corridors',
  risk_zones: 'risk zones',
  critical_infrastructure: 'infrastructure',
  warming_centres: 'warming centres',
  incidents: 'incidents',
  fleet_positions: 'dispatch positions',
  fleet_vehicles: 'vehicles',
  fleet_routes: 'routes',
};

const RISK_FILTERS: RiskFilter[] = ['All', 'Critical', 'High', 'Moderate', 'Low'];

const BADGE_STYLES: Record<RiskLevel, string> = {
  Low: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
  Moderate: 'bg-sev-high-bg border-sev-high-border text-sev-high',
  High: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
  Critical: 'bg-sev-critical-solid border-sev-critical-solid text-white',
};

const REALTIME_LABEL: Record<RealtimeHealth, string> = {
  idle: 'Realtime off',
  connecting: 'Realtime connecting',
  live: 'Realtime live',
  degraded: 'Realtime degraded, retrying',
};

type MapStatus = 'unconfigured' | 'loading' | 'error' | 'partial' | 'ready';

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
  const { refresh } = ops;
  const [layers, setLayers] = useState<MapLayerVisibility>(INITIAL_LAYERS);
  const [risk, setRisk] = useState<RiskFilter>('All');
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ key: string; nonce: number } | null>(null);

  // Load state per table. A table counts as ready only after its rows came from Supabase.
  const readyTables = useMemo(
    () => new Set(LIVE_TABLES.filter((t) => ops.tableStatus[t]?.phase === 'ready')),
    [ops.tableStatus],
  );
  const failedTables = LIVE_TABLES.filter((t) => ops.tableStatus[t]?.phase === 'error');
  const firstTableError = failedTables.map((t) => ops.tableStatus[t]?.error).find(Boolean) ?? null;

  const mapStatus: MapStatus = !SUPABASE_CONFIGURED
    ? 'unconfigured'
    : failedTables.length === LIVE_TABLES.length
      ? 'error'
      : readyTables.size === 0
        ? 'loading'
        : failedTables.length > 0
          ? 'partial'
          : 'ready';

  // Rows from tables that are not ready are withheld. Bundled sample rows are never drawn on this page.
  const gated = useMemo<LiveMapInput>(
    () => ({
      corridors: readyTables.has('corridors') ? ops.corridors : [],
      riskZones: readyTables.has('risk_zones') ? ops.riskZones : [],
      infrastructure: readyTables.has('critical_infrastructure') ? ops.infrastructure : [],
      warmingCentres: readyTables.has('warming_centres') ? ops.warmingCentres : [],
      incidents: readyTables.has('incidents') ? incidents : [],
      fleetPositions: readyTables.has('fleet_positions') ? ops.fleetPositions : [],
      vehicles: readyTables.has('fleet_vehicles') ? fleetOps.vehicles : [],
      routes: readyTables.has('fleet_routes') ? fleetOps.routes : [],
    }),
    [
      readyTables,
      ops.corridors,
      ops.riskZones,
      ops.infrastructure,
      ops.warmingCentres,
      ops.fleetPositions,
      incidents,
      fleetOps.vehicles,
      fleetOps.routes,
    ],
  );

  const model = useMemo(() => buildLiveMapModel(gated, risk), [gated, risk]);

  const rawTotal = gated.corridors.length + gated.riskZones.length + gated.incidents.length
    + gated.warmingCentres.length + gated.fleetPositions.length + gated.vehicles.length
    + gated.infrastructure.length + gated.routes.length;
  const databaseEmpty = mapStatus === 'ready' && rawTotal === 0;
  const filtersEmpty =
    mapStatus === 'ready' &&
    !databaseEmpty &&
    model.corridors.length + model.riskZones.length + model.incidents.length
      + model.warmingCentres.length + model.fleetPositions.length + model.vehicles.length === 0;

  const counts: Partial<Record<LayerKey, number>> = {
    corridors: model.corridors.length,
    highRiskCorridors: model.highRiskCorridors.length,
    riskZones: model.riskZones.filter((z) => z.kind !== 'snow-ice-affected').length,
    snowIceAreas: model.riskZones.filter((z) => z.kind === 'snow-ice-affected').length,
    incidents: model.incidents.length,
    warmingCentres: model.warmingCentres.length,
    infrastructure: model.infrastructure.length,
    fleet: model.fleetPositions.length,
    vehicles: model.vehicles.length,
    routes: model.routes.length,
  };

  const openIncidents = useMemo(
    () =>
      gated.incidents.filter(
        (inc) => inc.status !== 'Contained' && (risk === 'All' || inc.riskLevel === risk),
      ),
    [gated.incidents, risk],
  );
  const activeVehicles = gated.vehicles.filter((v) => v.status === 'Active').length;
  const highRiskCorridorTotal = gated.corridors.filter((c) => isHighRisk(c.riskLevel)).length;

  const toggleLayer = useCallback(
    (key: LayerKey) => setLayers((prev) => ({ ...prev, [key]: !prev[key] })),
    [],
  );

  const handleSelectCorridor = useCallback((id: string) => {
    setSelectedCorridorId(id);
    setSelectedZoneId(null);
  }, []);

  const handleSelectZone = useCallback((id: string) => {
    setSelectedZoneId(id);
    setSelectedCorridorId(null);
  }, []);

  /**
   * Panel row → map. Turns on the layer the feature lives in (if it is hidden), then asks the map
   * to pan to it and open its popup. Layer and focus change in one update, so the map draws both together.
   */
  const focusFeature = useCallback(
    (popupKey: string, layerKey: LayerKey) => {
      if (!layers[layerKey]) setLayers((prev) => ({ ...prev, [layerKey]: true }));
      setFocusRequest((prev) => ({ key: popupKey, nonce: (prev?.nonce ?? 0) + 1 }));
    },
    [layers],
  );

  const retry = useCallback(async () => {
    setRetrying(true);
    try {
      await refresh();
    } finally {
      setRetrying(false);
    }
  }, [refresh]);

  const stats = [
    { label: 'Open incidents', value: openIncidents.length, tile: 'fg-tile-orange', Icon: Warning },
    { label: 'Vehicles active', value: `${activeVehicles}/${gated.vehicles.length}`, tile: 'fg-tile-green', Icon: Truck },
    { label: 'High-risk corridors', value: highRiskCorridorTotal, tile: 'fg-tile-purple', Icon: Snowflake },
  ];

  let overlayText: string | null = null;
  if (mapStatus === 'unconfigured') {
    overlayText =
      'Supabase is not configured (VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY). No map data is shown.';
  } else if (mapStatus === 'loading') {
    overlayText = 'Loading corridors, incidents and fleet positions from Supabase…';
  } else if (mapStatus === 'error') {
    overlayText = `Map data could not be loaded from Supabase${firstTableError ? `: ${firstTableError}` : '.'}`;
  } else if (databaseEmpty) {
    overlayText = 'The database has no Live Map records yet.';
  } else if (filtersEmpty) {
    overlayText = 'No records match the current layer and risk filters.';
  }

  const statusChip =
    mapStatus === 'unconfigured'
      ? { label: 'Not connected', tone: 'bg-sev-high-bg border-sev-high-border text-sev-high' }
      : mapStatus === 'error'
        ? { label: 'Load failed', tone: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical' }
        : mapStatus === 'loading'
          ? { label: 'Loading', tone: 'bg-status-stale-bg border-status-stale-border text-status-stale' }
          : mapStatus === 'partial'
            ? { label: 'Partial data', tone: 'bg-sev-high-bg border-sev-high-border text-sev-high' }
            : { label: 'Supabase connected', tone: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal' };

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
          <span
            className={`inline-flex h-8 items-center rounded-full border px-2.5 font-mono text-[11px] font-semibold ${statusChip.tone}`}
            aria-label={`Data source: ${statusChip.label}`}
          >
            {statusChip.label}
          </span>
          <span className="inline-flex h-8 items-center rounded-full border border-subtle px-2.5 font-mono text-[11px] text-ink-muted">
            {REALTIME_LABEL[ops.realtimeHealth]}
          </span>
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
            <span>{fleetOps.simulating ? 'Pause simulated GPS' : 'Resume simulated GPS'}</span>
          </button>
        </div>
      </section>

      {/* Load problems: shown above the map, with a retry */}
      {(mapStatus === 'partial' || mapStatus === 'error') && (
        <div
          role="alert"
          className="fg-glass-card flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-sev-critical-border p-3 text-[12px]"
        >
          <span className="text-ink-primary">
            {mapStatus === 'error'
              ? 'Live Map data could not be loaded from Supabase.'
              : `Some map data could not be loaded (${failedTables
                  .map((t) => TABLE_LABEL[t] ?? t)
                  .join(', ')}). Other layers are shown.`}
            {firstTableError ? <span className="ml-1 font-mono text-[11px] text-ink-muted">{firstTableError}</span> : null}
          </span>
          <button
            type="button"
            onClick={() => void retry()}
            disabled={retrying}
            className="fg-focus-ring fg-btn-outline inline-flex h-8 items-center rounded-full px-3 text-[12px] font-semibold disabled:opacity-60"
          >
            {retrying ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}

      {/* Layer and risk filters */}
      <div className="flex flex-col gap-2">
        <div role="group" aria-label="Map layers" className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-[11px] font-semibold tracking-[0.06em] text-ink-muted uppercase">
            Layers
          </span>
          {LAYER_OPTIONS.map(({ key, label }) => {
            const on = Boolean(layers[key]);
            const count = counts[key];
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
                {count !== undefined && (
                  <span className="fg-tabular font-mono text-[10px] text-ink-muted">{count}</span>
                )}
              </button>
            );
          })}
        </div>
        <div role="group" aria-label="Risk filter" className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-[11px] font-semibold tracking-[0.06em] text-ink-muted uppercase">
            Risk
          </span>
          {RISK_FILTERS.map((level) => {
            const active = risk === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setRisk(level)}
                aria-pressed={active}
                className={`fg-focus-ring inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] transition-colors ${
                  active
                    ? 'bg-selected font-semibold text-ink-primary ring-1 ring-emerald-border'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {level !== 'All' && (
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: getRiskColorConfig(level).hex }}
                  />
                )}
                {level}
              </button>
            );
          })}
          <span className="ml-auto font-mono text-[10px] text-ink-muted">
            {fleetOps.simulating ? 'SIMULATED GPS' : 'SIMULATED GPS PAUSED'}
            {fleetOps.lastTickEst ? ` · ${fleetOps.lastTickEst}` : ''}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Map */}
        <section
          aria-labelledby="live-map-canvas-heading"
          className="fg-glass-card flex flex-col rounded-[var(--radius-lg)] p-4 sm:p-5 lg:col-span-8 xl:col-span-9"
        >
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="fg-tile fg-tile-blue h-9 w-9 rounded-xl">
                <MapTrifold size={18} weight="fill" aria-hidden="true" />
              </span>
              <h2
                id="live-map-canvas-heading"
                className="fg-heading text-[16px] font-bold tracking-[-0.01em]"
              >
                Toronto Live Operations
              </h2>
              <span className="hidden font-mono text-[11px] text-ink-muted sm:inline">
                · GTA corridors, incidents & fleet
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenCorridorMonitor(selectedCorridorId ?? undefined)}
              className="fg-focus-ring inline-flex items-center gap-1 rounded-[var(--radius-xs)] px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary transition-colors hover:text-emerald-accent"
            >
              <span>Corridor Monitor</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </div>

          <div className="relative flex-1">
            <TorontoLeafletMap
              theme={theme}
              corridors={model.corridors}
              zones={model.riskZones}
              infrastructure={model.infrastructure}
              warmingCentres={model.warmingCentres}
              incidents={model.incidents}
              fleet={fleet}
              fleetPositions={model.fleetPositions}
              layers={layers}
              selectedCorridorId={selectedCorridorId}
              selectedZoneId={selectedZoneId}
              selectedIncidentId={selectedIncidentId}
              onSelectCorridor={handleSelectCorridor}
              onSelectZone={handleSelectZone}
              onSelectIncident={onSelectIncident}
              vehicles={model.vehicles}
              routes={model.routes}
              selectedVehicleId={fleetOps.selectedVehicleId}
              selectedRouteId={fleetOps.selectedRouteId}
              onSelectVehicle={fleetOps.selectVehicle}
              onSelectRoute={fleetOps.selectRoute}
              richPopups
              focusRequest={focusRequest}
              showLegend
              heightClass="h-[420px] sm:h-[520px] lg:h-[calc(100vh-390px)] lg:min-h-[500px]"
            />
            {overlayText && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute inset-x-6 top-1/2 z-[450] -translate-y-1/2 rounded-[var(--radius-md)] border border-[#C8E2F5] bg-white/95 px-4 py-3 text-center text-[12px] text-[#172B45] shadow-[0_8px_20px_rgb(22_139_235_/_0.14)]"
              >
                {overlayText}
              </div>
            )}
          </div>

          <p className="mt-3 text-[11px] leading-5 text-ink-muted">
            Vehicle and dispatch positions are <strong className="font-semibold text-ink-secondary">SIMULATED GPS</strong>:
            generated in this browser and stored as sample records. They are not live telemetry.
            Positions from verified live feeds would be labelled Live GPS.
          </p>
          {model.unplacedVehicles.length > 0 && (
            <p className="text-[11px] text-ink-muted">
              {model.unplacedVehicles.length} vehicle{model.unplacedVehicles.length === 1 ? '' : 's'} without a
              valid position are not drawn.
            </p>
          )}
        </section>

        {/* Side panels */}
        <aside className="flex flex-col gap-4 lg:col-span-4 xl:col-span-3">
          <section
            aria-labelledby="live-map-incidents-heading"
            className="fg-glass-card rounded-[var(--radius-lg)] p-4"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h2 id="live-map-incidents-heading" className="fg-heading text-[14px] font-bold">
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
              {openIncidents.map((inc) => {
                const placed = isPlottableLatLng(inc.lat, inc.lng);
                return (
                  <li key={inc.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectIncident(inc);
                        if (placed) focusFeature(`incident:${inc.id}`, 'incidents');
                      }}
                      aria-current={inc.id === selectedIncidentId ? 'true' : undefined}
                      title={placed ? 'Show on map' : 'No map location'}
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
                          {placed ? '' : ' · no map location'}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE_STYLES[inc.riskLevel]}`}
                      >
                        {inc.riskLevel}
                      </span>
                    </button>
                  </li>
                );
              })}
              {!readyTables.has('incidents') && (
                <li className="px-2 py-3 text-[12px] text-ink-muted">
                  {mapStatus === 'error' || ops.tableStatus.incidents?.phase === 'error'
                    ? 'Incidents could not be loaded.'
                    : 'Loading incidents…'}
                </li>
              )}
              {readyTables.has('incidents') && openIncidents.length === 0 && (
                <li className="px-2 py-3 text-[12px] text-ink-muted">No open incidents.</li>
              )}
            </ul>
          </section>

          <section
            aria-labelledby="live-map-warming-heading"
            className="fg-glass-card rounded-[var(--radius-lg)] p-4"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h2 id="live-map-warming-heading" className="fg-heading text-[14px] font-bold">
                Warming Centres
              </h2>
              <span className="font-mono text-[10px] text-ink-muted">{model.warmingCentres.length} shown</span>
            </div>
            <ul className="flex max-h-[200px] flex-col gap-1 overflow-y-auto pr-1">
              {model.warmingCentres.map((centre) => (
                <li key={centre.id}>
                  <button
                    type="button"
                    onClick={() => focusFeature(`warming:${centre.id}`, 'warmingCentres')}
                    title="Show on map"
                    className="fg-focus-ring flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-hover"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-semibold text-ink-primary">
                        {centre.name}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-ink-muted">
                        {centre.occupied}/{centre.capacity} occupied
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] font-semibold text-ink-secondary">
                      {centre.status}
                    </span>
                  </button>
                </li>
              ))}
              {!readyTables.has('warming_centres') && (
                <li className="px-2 py-3 text-[12px] text-ink-muted">
                  {ops.tableStatus.warming_centres?.phase === 'error'
                    ? 'Warming centres could not be loaded.'
                    : 'Loading warming centres…'}
                </li>
              )}
              {readyTables.has('warming_centres') && model.warmingCentres.length === 0 && (
                <li className="px-2 py-3 text-[12px] text-ink-muted">No warming centres with valid locations.</li>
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
              {gated.vehicles.map((vehicle) => {
                const visual = FLEET_STATUS_VISUALS[vehicle.status];
                const selected = vehicle.id === fleetOps.selectedVehicleId;
                const hasFix = isPlottableLatLng(vehicle.telemetry.lat, vehicle.telemetry.lng);
                return (
                  <li key={vehicle.id}>
                    <button
                      type="button"
                      onClick={() => {
                        fleetOps.selectVehicle(vehicle.id);
                        if (hasFix) focusFeature(`vehicle:${vehicle.id}`, 'vehicles');
                      }}
                      title={hasFix ? 'Show on map' : 'No position'}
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
                            {hasFix ? ' · simulated GPS' : ' · no position'}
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
              {!readyTables.has('fleet_vehicles') && (
                <li className="px-2 py-3 text-[12px] text-ink-muted">
                  {ops.tableStatus.fleet_vehicles?.phase === 'error'
                    ? 'Vehicles could not be loaded.'
                    : 'Loading vehicles…'}
                </li>
              )}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
