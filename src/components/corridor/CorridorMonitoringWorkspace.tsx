import { useOperationalData } from '@/data/OperationalDataProvider';
import { MapTrifold } from '@phosphor-icons/react';
import { CorridorDetailPanel } from '@/components/corridor/CorridorDetailPanel';
import { CorridorFilterBar } from '@/components/corridor/CorridorFilterBar';
import { TorontoLeafletMap } from '@/components/corridor/TorontoLeafletMap';
import { useCorridorMonitoring } from '@/hooks/useCorridorMonitoring';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import type { MapLayerVisibility } from '@/types/corridor';
import type { FleetUnit, RiskLevel, ThemeMode, WinterIncident } from '@/types/shell';

interface CorridorMonitoringWorkspaceProps {
  theme: ThemeMode;
  incidents: WinterIncident[];
  fleet: FleetUnit[];
  selectedIncidentId: string | null;
  onSelectIncident: (incident: WinterIncident) => void;
}

const LAYER_CONTROLS: { key: keyof MapLayerVisibility; label: string }[] = [
  { key: 'corridors', label: 'Corridors' },
  { key: 'riskZones', label: 'Risk Zones' },
  { key: 'snowIceAreas', label: 'Snow & Ice' },
  { key: 'infrastructure', label: 'Infrastructure' },
  { key: 'incidents', label: 'Incidents' },
  { key: 'fleet', label: 'Fleet' },
];

const RISK_LEGEND: RiskLevel[] = ['Low', 'Moderate', 'High', 'Critical'];

export function CorridorMonitoringWorkspace({
  theme,
  incidents,
  fleet,
  selectedIncidentId,
  onSelectIncident,
}: CorridorMonitoringWorkspaceProps) {
  const ops = useOperationalData();
  const {
    filters,
    layers,
    filteredCorridors,
    filteredZones,
    filteredIncidents,
    filteredInfrastructure,
    selectedCorridor,
    selectedZone,
    activeFilterCount,
    selectCorridor,
    selectZone,
    toggleRiskLevel,
    toggleRoadCondition,
    toggleIncidentType,
    toggleArea,
    setSearchQuery,
    resetFilters,
    toggleLayer,
  } = useCorridorMonitoring(incidents);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Header & Layer Toggles */}
      <section className="fg-glass-card flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-border bg-emerald-tint text-emerald-accent">
            <MapTrifold size={20} weight="duotone" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-[18px] leading-6 font-semibold text-ink-primary">
              Interactive Corridor Risk Monitoring
            </h1>
            <p className="text-[12px] text-ink-muted">
              Toronto road corridors, weather risk zones, snow/ice footprints, infrastructure &amp; fleet AVL
            </p>
          </div>
        </div>

        {/* Layer Visibility Toggles */}
        <div
          role="group"
          aria-label="Map layer visibility toggles"
          className="flex flex-wrap items-center gap-1.5"
        >
          {LAYER_CONTROLS.map((layer) => {
            const active = layers[layer.key];
            return (
              <button
                key={layer.key}
                type="button"
                onClick={() => toggleLayer(layer.key)}
                aria-pressed={active}
                className={`fg-focus-ring inline-flex h-7 items-center rounded-[var(--radius-xs)] border px-2 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                    : 'border-subtle bg-elevated text-ink-muted hover:text-ink-primary'
                }`}
              >
                {layer.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Filters */}
      <CorridorFilterBar
        filters={filters}
        activeFilterCount={activeFilterCount}
        onToggleRiskLevel={toggleRiskLevel}
        onToggleRoadCondition={toggleRoadCondition}
        onToggleIncidentType={toggleIncidentType}
        onToggleArea={toggleArea}
        onSearchChange={setSearchQuery}
        onReset={resetFilters}
      />

      {/* Main Split: Leaflet Map + Corridor Selector (Left) & Corridor Detail Panel (Right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col gap-3 lg:col-span-7 xl:col-span-8">
          <div className="fg-glass-card flex flex-col gap-3 rounded-[var(--radius-lg)] p-3.5 sm:p-4">
            <TorontoLeafletMap
              theme={theme}
              corridors={filteredCorridors}
              zones={filteredZones}
              infrastructure={filteredInfrastructure}
              incidents={filteredIncidents}
              fleet={fleet}
              fleetPositions={ops.fleetPositions}
              layers={layers}
              selectedCorridorId={selectedCorridor?.id ?? null}
              selectedZoneId={selectedZone?.id ?? null}
              selectedIncidentId={selectedIncidentId}
              onSelectCorridor={selectCorridor}
              onSelectZone={selectZone}
              onSelectIncident={onSelectIncident}
              heightClass="h-[340px] sm:h-[420px] lg:h-[440px]"
            />

            {/* Color-Coded Risk Level Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold text-ink-primary">
                Corridor &amp; Zone Risk Levels
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {RISK_LEGEND.map((level) => {
                  const cfg = getRiskColorConfig(level);
                  return (
                    <span key={level} className="inline-flex items-center gap-1.5 text-ink-secondary">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cfg.hex }}
                      />
                      <span>{cfg.label}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Clickable Corridor Selector Strip (Keyboard & Mobile Friendly) */}
          <section
            aria-label="Filtered Toronto corridors list"
            className="fg-glass-card rounded-[var(--radius-lg)] p-3.5"
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                Monitored Road Corridors ({filteredCorridors.length})
              </h2>
              <span className="text-[11px] text-ink-muted">
                Select a corridor to inspect telemetry
              </span>
            </div>

            {filteredCorridors.length === 0 ? (
              <div className="rounded-[var(--radius-sm)] border border-subtle bg-elevated px-3 py-3 text-[12px] text-ink-muted">
                No corridors match the active filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {filteredCorridors.map((corridor) => {
                  const cfg = getRiskColorConfig(corridor.riskLevel);
                  const isSelected = selectedCorridor?.id === corridor.id && !selectedZone;

                  return (
                    <button
                      key={corridor.id}
                      type="button"
                      onClick={() => selectCorridor(corridor.id)}
                      aria-pressed={isSelected}
                      className={`fg-focus-ring flex items-center justify-between gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? 'border-emerald-border bg-emerald-tint'
                          : 'border-subtle bg-elevated hover:bg-hover'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-semibold text-ink-primary">
                          {corridor.shortName}
                        </div>
                        <div className="truncate text-[11px] text-ink-muted">
                          {corridor.roadCondition} · {corridor.temperatureC} °C
                        </div>
                      </div>
                      <span
                        className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full border px-2 font-mono text-[10px] font-semibold"
                        style={{
                          borderColor: cfg.hex,
                          color: cfg.hex,
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: cfg.hex }}
                        />
                        {corridor.riskLevel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Selected Corridor / Zone Details */}
        <div className="lg:col-span-5 xl:col-span-4">
          <CorridorDetailPanel
            corridor={selectedCorridor}
            zone={selectedZone}
            incidents={incidents}
            fleet={fleet}
            onSelectIncident={onSelectIncident}
          />
        </div>
      </div>
    </div>
  );
}
