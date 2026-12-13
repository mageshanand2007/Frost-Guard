import { useMemo, useState } from 'react';
import { ArrowRight, MapTrifold } from '@phosphor-icons/react';
import { TorontoLeafletMap } from '@/components/corridor/TorontoLeafletMap';
import {
  CRITICAL_INFRASTRUCTURE,
  INITIAL_FLEET_POSITIONS,
  TORONTO_CORRIDORS,
  TORONTO_RISK_ZONES,
} from '@/data/corridorMonitoringData';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import type { MapLayerVisibility } from '@/types/corridor';
import type { FleetUnit, RiskLevel, ThemeMode, WinterIncident } from '@/types/shell';

interface TorontoRiskMapCardProps {
  theme: ThemeMode;
  incidents: WinterIncident[];
  fleet: FleetUnit[];
  selectedIncidentId: string | null;
  onSelectIncident: (incident: WinterIncident) => void;
  onOpenCorridorMonitor: (corridorId?: string) => void;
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
}: TorontoRiskMapCardProps) {
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'All'>('All');
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const visibleCorridors = useMemo(
    () =>
      riskFilter === 'All'
        ? TORONTO_CORRIDORS
        : TORONTO_CORRIDORS.filter((c) => c.riskLevel === riskFilter),
    [riskFilter],
  );

  const visibleZones = useMemo(
    () =>
      riskFilter === 'All'
        ? TORONTO_RISK_ZONES
        : TORONTO_RISK_ZONES.filter((z) => z.riskLevel === riskFilter),
    [riskFilter],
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
          <MapTrifold
            size={20}
            weight="duotone"
            aria-hidden="true"
            className="text-emerald-accent"
          />
          <h2
            id="risk-map-heading"
            className="text-[16px] font-semibold tracking-[-0.01em] text-ink-primary"
          >
            Risk Map
          </h2>
          <span className="hidden font-mono text-[11px] text-ink-muted sm:inline">
            · Toronto &amp; GTA Corridors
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
          infrastructure={CRITICAL_INFRASTRUCTURE}
          incidents={visibleIncidents}
          fleet={fleet}
          fleetPositions={INITIAL_FLEET_POSITIONS}
          layers={COMPACT_LAYERS}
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
          heightClass="h-[290px] sm:h-[340px] lg:h-full lg:min-h-[340px]"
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
