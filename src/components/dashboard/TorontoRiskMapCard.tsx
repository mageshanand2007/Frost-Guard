import { useOperationalData } from '@/data/OperationalDataProvider';
import { useMemo, useState } from 'react';
import { ArrowRight, MapTrifold } from '@phosphor-icons/react';
import { TorontoLeafletMap } from '@/components/corridor/TorontoLeafletMap';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import type { MapLayerVisibility } from '@/types/corridor';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';
import type { FleetUnit, RiskLevel, ThemeMode, WinterIncident } from '@/types/shell';

interface TorontoRiskMapCardProps {
  theme: ThemeMode;
  incidents: WinterIncident[];
  fleet: FleetUnit[];
  selectedIncidentId: string | null;
  onSelectIncident: (incident: WinterIncident) => void;
  onOpenCorridorMonitor: (corridorId?: string) => void;
  /** Overrides the default compact layer set (used by the Live Map page). */
  layers?: MapLayerVisibility;
  heightClass?: string;
  title?: string;
  subtitle?: string;
  vehicles?: FleetVehicle[];
  routes?: FleetRoute[];
  selectedVehicleId?: string | null;
  selectedRouteId?: string | null;
  onSelectVehicle?: (id: string) => void;
  onSelectRoute?: (id: string) => void;
}

const LEGEND_ITEMS: RiskLevel[] = ['Low', 'Moderate', 'High', 'Critical'];

const COMPACT_LAYERS: MapLayerVisibility = {
  corridors: true,
  riskZones: true,
  snowIceAreas: true,
  infrastructure: true,
  incidents: true,
  fleet: true,
  vehicles: false,
  routes: false,
};

export function TorontoRiskMapCard({
  theme,
  incidents,
  fleet,
  selectedIncidentId,
  onSelectIncident,
  onOpenCorridorMonitor,
  layers = COMPACT_LAYERS,
  heightClass = 'h-[290px] sm:h-[340px] lg:h-full lg:min-h-[340px]',
  title = 'Risk Map',
  subtitle = 'Toronto & GTA Corridors',
  vehicles,
  routes,
  selectedVehicleId,
  selectedRouteId,
  onSelectVehicle,
  onSelectRoute,
}: TorontoRiskMapCardProps) {
  const ops = useOperationalData();
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'All'>('All');
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const visibleCorridors = useMemo(
    () =>
      riskFilter === 'All'
        ? ops.corridors
        : ops.corridors.filter((c) => c.riskLevel === riskFilter),
    [ops.corridors, riskFilter],
  );

  const visibleZones = useMemo(
    () =>
      riskFilter === 'All'
        ? ops.riskZones
        : ops.riskZones.filter((z) => z.riskLevel === riskFilter),
    [ops.riskZones, riskFilter],
  );

  const visibleIncidents = useMemo(
    () =>
      riskFilter === 'All'
        ? incidents
        : incidents.filter((item) => item.riskLevel === riskFilter),
    [incidents, riskFilter],
  );

  return (
    <section
      aria-labelledby="risk-map-heading"
      className="fg-glass-card flex h-full flex-col rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      {/* Header */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="fg-tile fg-tile-blue h-9 w-9 rounded-xl">
            <MapTrifold size={18} weight="fill" aria-hidden="true" />
          </span>
          <h2
            id="risk-map-heading"
            className="fg-heading text-[16px] font-bold tracking-[-0.01em]"
          >
            {title}
          </h2>
          <span className="hidden font-mono text-[11px] text-ink-muted sm:inline">
            · {subtitle}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenCorridorMonitor(selectedCorridorId ?? undefined)}
            className="fg-focus-ring inline-flex items-center gap-1 rounded-[var(--radius-xs)] px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary transition-colors hover:text-emerald-accent"
          >
            <span>Corridor Monitor</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-border bg-emerald-tint px-2.5 py-0.5 text-[11px] font-semibold text-emerald-accent">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-emerald-accent"
            />
            <span>Live</span>
          </span>
        </div>
      </div>

      {/* Real Interactive Leaflet Toronto Corridor Map */}
      <div className="flex-1">
        <TorontoLeafletMap
          theme={theme}
          corridors={visibleCorridors}
          zones={visibleZones}
          infrastructure={ops.infrastructure}
          incidents={visibleIncidents}
          fleet={fleet}
          fleetPositions={ops.fleetPositions}
          layers={layers}
          selectedCorridorId={selectedCorridorId}
          selectedZoneId={selectedZoneId}
          selectedIncidentId={selectedIncidentId}
          onSelectCorridor={(id) => {
            setSelectedCorridorId(id);
            setSelectedZoneId(null);
          }}
          onSelectZone={(id) => {
            setSelectedZoneId(id);
            setSelectedCorridorId(null);
          }}
          onSelectIncident={onSelectIncident}
          vehicles={vehicles}
          routes={routes}
          selectedVehicleId={selectedVehicleId}
          selectedRouteId={selectedRouteId}
          onSelectVehicle={onSelectVehicle}
          onSelectRoute={onSelectRoute}
          heightClass={heightClass}
        />
      </div>

      {/* Bottom Risk Level Legend & Interactive Filter */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className="font-semibold text-ink-primary">Risk Level</span>
        <div className="flex flex-wrap items-center gap-2.5">
          {LEGEND_ITEMS.map((level) => {
            const active = riskFilter === level;
            const cfg = getRiskColorConfig(level);
            return (
              <button
                key={level}
                type="button"
                onClick={() =>
                  setRiskFilter((prev) => (prev === level ? 'All' : level))
                }
                aria-pressed={active}
                className={`fg-focus-ring inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] transition-colors ${
                  active
                    ? 'bg-selected font-semibold text-ink-primary ring-1 ring-emerald-border'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: cfg.hex }}
                />
                <span>{level}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
