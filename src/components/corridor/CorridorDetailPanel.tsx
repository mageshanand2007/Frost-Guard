import {
  Clock,
  CloudSnow,
  Database,
  MapPin,
  RoadHorizon,
  ShieldCheck,
  ThermometerCold,
  Warning,
} from '@phosphor-icons/react';
import {
  getCorridorActiveIncidents,
  getRiskColorConfig,
} from '@/services/corridorProcessor';
import type {
  DataProvenance,
  WeatherRiskZone,
  WinterCorridor,
} from '@/types/corridor';
import type { FleetUnit, WinterIncident } from '@/types/shell';

interface CorridorDetailPanelProps {
  corridor: WinterCorridor | null;
  zone: WeatherRiskZone | null;
  incidents: WinterIncident[];
  fleet: FleetUnit[];
  onSelectIncident: (incident: WinterIncident) => void;
}

function ProvenanceBanner({ provenance }: { provenance: DataProvenance }) {
  const isVerified = provenance.sourceKind === 'verified-live';
  return (
    <div
      className={`flex items-start gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-[11px] ${
        isVerified
          ? 'border-status-nominal-border bg-status-nominal-bg text-status-nominal'
          : 'border-sev-advisory-border bg-sev-advisory-bg text-ice'
      }`}
    >
      <Database size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <div className="font-mono font-semibold uppercase">
          {isVerified ? 'Verified Live Telemetry' : 'Sample / Simulated Telemetry'}
        </div>
        <div className="mt-0.5 text-ink-secondary">
          Source: {provenance.sourceName}
          {provenance.verifiedAt ? ` · Verified ${provenance.verifiedAt}` : ' · API feed pending'}
        </div>
      </div>
    </div>
  );
}

export function CorridorDetailPanel({
  corridor,
  zone,
  incidents,
  fleet,
  onSelectIncident,
}: CorridorDetailPanelProps) {
  if (zone) {
    const cfg = getRiskColorConfig(zone.riskLevel);
    return (
      <aside
        aria-label="Selected weather risk zone details"
        className="fg-glass-card flex h-full flex-col gap-4 rounded-[var(--radius-lg)] p-4 sm:p-5"
      >
        <ProvenanceBanner provenance={zone.provenance} />

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              {zone.kind === 'snow-ice-affected'
                ? 'Snow & Ice Affected Area'
                : 'Winter Weather Risk Zone'}
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                borderColor: cfg.hex,
                color: cfg.hex,
                backgroundColor: 'rgb(255 255 255 / 0.9)',
              }}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: cfg.hex }}
              />
              <span>{cfg.label}</span>
            </span>
          </div>

          <h2 className="mt-1.5 text-[17px] leading-6 font-semibold text-ink-primary">
            {zone.name}
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-muted">
            <MapPin size={13} aria-hidden="true" />
            <span>{zone.area}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
            <div className="text-[11px] text-ink-muted">Air / Surface Temp</div>
            <div className="fg-tabular mt-1 font-mono text-[18px] font-bold text-ink-primary">
              {zone.temperatureC} °C
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
            <div className="text-[11px] text-ink-muted">Ice Probability</div>
            <div className="fg-tabular mt-1 font-mono text-[18px] font-bold text-ink-primary">
              {zone.iceProbabilityPct}%
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
            <div className="text-[11px] text-ink-muted">Affected Footprint</div>
            <div className="fg-tabular mt-1 font-mono text-[15px] font-semibold text-ink-primary">
              {zone.snowAffectedKm2} km²
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
            <div className="text-[11px] text-ink-muted">Last Updated</div>
            <div className="fg-tabular mt-1 font-mono text-[14px] font-semibold text-ink-primary">
              {zone.lastUpdatedEst}
            </div>
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3.5 text-[13px] leading-5 text-ink-secondary">
          {zone.summary}
        </div>
      </aside>
    );
  }

  if (!corridor) {
    return (
      <aside
        aria-label="Corridor details"
        className="fg-glass-card flex h-full flex-col items-center justify-center rounded-[var(--radius-lg)] p-6 text-center"
      >
        <RoadHorizon size={28} className="mb-2 text-ink-muted" aria-hidden="true" />
        <p className="text-[14px] font-semibold text-ink-primary">
          No Corridor Selected
        </p>
        <p className="mt-1 text-[12px] text-ink-muted">
          Adjust filters or click any Toronto road corridor or risk zone on the map.
        </p>
      </aside>
    );
  }

  const cfg = getRiskColorConfig(corridor.riskLevel);
  const activeIncidents = getCorridorActiveIncidents(corridor, incidents);
  const assignedFleet = fleet.filter(
    (u) =>
      u.status === 'Deployed' &&
      u.corridor.toLowerCase().includes(corridor.shortName.split(' ')[0].toLowerCase()),
  );

  return (
    <aside
      aria-label="Selected corridor telemetry and incidents"
      className="fg-glass-card flex h-full flex-col gap-3.5 rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      <ProvenanceBanner provenance={corridor.provenance} />

      {/* Corridor Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold text-ink-muted">
            {corridor.id} · {corridor.area.toUpperCase()}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
            style={{
              borderColor: cfg.hex,
              color: cfg.hex,
              backgroundColor: 'rgb(255 255 255 / 0.9)',
            }}
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: cfg.hex }}
            />
            <span>{cfg.label}</span>
          </span>
        </div>

        <h2 className="mt-1.5 text-[17px] leading-6 font-semibold text-ink-primary">
          {corridor.name}
        </h2>
        <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-ink-muted">
          <Clock size={12} aria-hidden="true" />
          <span>Last updated: {corridor.lastUpdatedEst}</span>
        </div>
        {corridor.weatherBasis && (
          <div className="mt-1 text-[11px] text-ink-muted">
            Weather: {corridor.weatherBasis.source} · {corridor.weatherBasis.location}
            {corridor.weatherBasis.activeHazards.length > 0
              ? ` · active: ${corridor.weatherBasis.activeHazards.join(', ')}`
              : ' · no active weather hazards'}
          </div>
        )}
      </div>

      {/* Telemetry Metrics */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <RoadHorizon size={13} aria-hidden="true" />
            <span>Road Condition</span>
          </div>
          <div className="mt-1 text-[14px] font-semibold text-ink-primary">
            {corridor.roadCondition}
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <ThermometerCold size={13} aria-hidden="true" />
            <span>Temperature</span>
          </div>
          <div className="fg-tabular mt-1 font-mono text-[15px] font-semibold text-ink-primary">
            {corridor.temperatureC} °C{' '}
            <span className="text-[11px] font-normal text-ink-muted">
              (WC {corridor.windChillC}°)
            </span>
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <CloudSnow size={13} aria-hidden="true" />
            <span>Snow Forecast (Today)</span>
          </div>
          <div className="fg-tabular mt-1 font-mono text-[15px] font-semibold text-ink-primary">
            {corridor.snowAccumulationCm.toFixed(1)} cm
          </div>
        </div>

        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>Ice Indicator (Forecast)</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="fg-tabular font-mono text-[15px] font-semibold text-ink-primary">
              {corridor.iceProbabilityPct}%
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-frame">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${corridor.iceProbabilityPct}%`,
                  backgroundColor: cfg.hex,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Assessment Notes */}
      <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated px-3 py-2.5 text-[12px] leading-5 text-ink-secondary">
        {corridor.notes}
        {assignedFleet.length > 0 && (
          <div className="mt-1.5 font-mono text-[11px] text-emerald-accent">
            Assigned Fleet: {assignedFleet.map((u) => u.callSign).join(', ')}
          </div>
        )}
      </div>

      {/* Active Incidents on Selected Corridor */}
      <div className="flex flex-1 flex-col">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Active Incidents ({activeIncidents.length})
          </h3>
        </div>

        {activeIncidents.length === 0 ? (
          <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated px-3 py-3 text-[12px] text-ink-muted">
            No active incidents reported on this corridor.
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {activeIncidents.map((inc) => (
              <li key={inc.id}>
                <button
                  type="button"
                  onClick={() => onSelectIncident(inc)}
                  className="fg-focus-ring flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-subtle bg-elevated px-3 py-2 text-left transition-colors hover:bg-hover"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Warning
                        size={13}
                        className="shrink-0 text-sev-high"
                        aria-hidden="true"
                      />
                      <span className="truncate text-[12px] font-semibold text-ink-primary">
                        {inc.title}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {inc.id} · {inc.status} · {inc.reportedAgo}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-emerald-accent">
                    Inspect →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
