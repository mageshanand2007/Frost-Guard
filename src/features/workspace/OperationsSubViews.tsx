import { useState } from 'react';
import {
  Broadcast,
  Buildings,
  DownloadSimple,
  Lightning,
  MagnifyingGlass,
  Truck,
} from '@phosphor-icons/react';
import { CorridorMonitoringWorkspace } from '@/components/corridor/CorridorMonitoringWorkspace';
import { RiskForecastCard } from '@/components/dashboard/RiskForecastCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  CRITICAL_INFRASTRUCTURE,
  WARMING_CENTRES,
} from '@/data/corridorMonitoringData';
import type {
  FleetUnit,
  ForecastPoint,
  OperationsModuleId,
  RiskLevel,
  SensorNode,
  ThemeMode,
  WinterIncident,
  WorkspaceViewId,
} from '@/types/shell';

interface OperationsSubViewsProps {
  view: Exclude<WorkspaceViewId, 'dashboard'>;
  activeModule: OperationsModuleId;
  theme: ThemeMode;
  incidents: WinterIncident[];
  forecast: ForecastPoint[];
  sensors: SensorNode[];
  fleet: FleetUnit[];
  selectedIncidentId: string | null;
  lastPredictionLabel: string;
  onSelectModule: (module: OperationsModuleId) => void;
  onSelectIncident: (inc: WinterIncident) => void;
  onRunPrediction: () => void;
  onOpenDeployModal: () => void;
  onOpenAlertModal: () => void;
}

export function OperationsSubViews({
  view,
  activeModule,
  theme,
  incidents,
  forecast,
  sensors,
  fleet,
  selectedIncidentId,
  lastPredictionLabel,
  onSelectModule,
  onSelectIncident,
  onRunPrediction,
  onOpenDeployModal,
  onOpenAlertModal,
}: OperationsSubViewsProps) {
  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<RiskLevel | 'All'>('All');

  if (view === 'monitoring') {
    const showHydro = activeModule === 'hydro-infra';

    return (
      <div className="flex flex-col gap-3.5">
        {/* Monitoring Sub-Tabs: Corridor Map | Hydro & Infra */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectModule('corridor-map')}
            aria-pressed={!showHydro}
            className={`fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium transition-colors ${
              !showHydro
                ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
            }`}
          >
            <span>Corridor Map</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectModule('hydro-infra')}
            aria-pressed={showHydro}
            className={`fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium transition-colors ${
              showHydro
                ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
            }`}
          >
            <Lightning size={14} aria-hidden="true" />
            <span>Hydro &amp; Infra</span>
          </button>
        </div>

        {!showHydro ? (
          <CorridorMonitoringWorkspace
            theme={theme}
            incidents={incidents}
            fleet={fleet}
            selectedIncidentId={selectedIncidentId}
            onSelectIncident={onSelectIncident}
          />
        ) : (
          <div className="flex flex-col gap-4">
            {/* Hydro & Critical Infrastructure Panel */}
            <section className="fg-glass-card rounded-[var(--radius-lg)] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Lightning size={20} className="text-emerald-accent" aria-hidden="true" />
                  <div>
                    <h1 className="text-[18px] font-semibold text-ink-primary">
                      Toronto Hydro &amp; Critical Infrastructure
                    </h1>
                    <p className="text-[12px] text-ink-muted">
                      Substations, hospital EMS corridors, transit hubs, and salt depots (Sample telemetry)
                    </p>
                  </div>
                </div>
                <StatusBadge variant="advisory" code="SAMPLE" label="Telemetry feed" />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CRITICAL_INFRASTRUCTURE.map((inf) => (
                  <div
                    key={inf.id}
                    className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-ice">
                        {inf.kind.toUpperCase()}
                      </span>
                      <StatusBadge
                        variant={
                          inf.status === 'Icing Watch'
                            ? 'critical'
                            : inf.status === 'Elevated Load'
                              ? 'high'
                              : 'nominal'
                        }
                        code={inf.id.slice(0, 7)}
                        label={inf.status}
                      />
                    </div>
                    <div className="mt-2 text-[14px] font-semibold text-ink-primary">
                      {inf.name}
                    </div>
                    <div className="mt-1 text-[12px] text-ink-secondary">{inf.detail}</div>
                    <div className="mt-2 font-mono text-[11px] text-ink-muted">
                      {inf.area} · {inf.lat.toFixed(4)}, {inf.lng.toFixed(4)}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* RWIS Sensor Table */}
            <section className="fg-glass-card rounded-[var(--radius-lg)] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Broadcast size={20} className="text-emerald-accent" aria-hidden="true" />
                  <div>
                    <h2 className="text-[16px] font-semibold text-ink-primary">
                      RWIS Road Weather Stations
                    </h2>
                    <p className="text-[12px] text-ink-muted">
                      Pavement temperature, surface grip index, and precipitation rates
                    </p>
                  </div>
                </div>
                <StatusBadge variant="nominal" code="RWIS" label="1,248 / 1,258 Online" />
              </div>

              <div className="overflow-x-auto rounded-[var(--radius-md)] border border-subtle">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-subtle bg-elevated font-mono text-[11px] text-ink-muted uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Station ID</th>
                      <th className="px-4 py-2.5">Location</th>
                      <th className="px-4 py-2.5">Corridor</th>
                      <th className="px-4 py-2.5 text-right">Surface Temp</th>
                      <th className="px-4 py-2.5 text-right">Grip Index</th>
                      <th className="px-4 py-2.5 text-right">Precip</th>
                      <th className="px-4 py-2.5 text-center">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-subtle">
                    {sensors.map((s) => (
                      <tr key={s.id} className="transition-colors hover:bg-hover">
                        <td className="px-4 py-3 font-mono text-[12px] text-emerald-accent">
                          {s.id}
                        </td>
                        <td className="px-4 py-3 font-medium text-ink-primary">{s.station}</td>
                        <td className="px-4 py-3 text-ink-secondary">{s.corridor}</td>
                        <td className="fg-tabular px-4 py-3 text-right font-mono text-ink-primary">
                          {s.surfaceTempC.toFixed(1)} °C
                        </td>
                        <td className="fg-tabular px-4 py-3 text-right font-mono text-ink-primary">
                          {s.gripIndex.toFixed(2)}
                        </td>
                        <td className="fg-tabular px-4 py-3 text-right font-mono text-ink-secondary">
                          {s.precipRateMmHr.toFixed(1)} mm/h
                        </td>
                        <td className="px-4 py-3 text-center">
                          <StatusBadge
                            variant={s.status === 'Warning' ? 'high' : 'nominal'}
                            code={s.status === 'Warning' ? 'ICE' : 'OK'}
                            label={s.status}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  if (view === 'prediction') {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <RiskForecastCard points={forecast} lastRunLabel={lastPredictionLabel} />
        </div>
        <section className="fg-glass-card flex flex-col justify-between rounded-[var(--radius-lg)] p-5 lg:col-span-5">
          <div>
            <h1 className="text-[18px] font-semibold text-ink-primary">
              72-Hour Winter Storm Horizon
            </h1>
            <p className="mt-1 text-[13px] text-ink-muted">
              Hourly corridor icing probability, snowfall accumulation, and wind-chill exposure across Toronto wards.
            </p>
            <div className="mt-4 divide-y divide-subtle rounded-[var(--radius-md)] border border-subtle">
              {forecast.map((pt) => (
                <div
                  key={pt.label}
                  className="flex items-center justify-between px-3.5 py-2 text-[12px]"
                >
                  <span className="font-mono font-semibold text-ink-primary">
                    +{pt.hourOffset}h ({pt.label})
                  </span>
                  <span className="fg-tabular font-mono text-ink-secondary">
                    Snow {pt.snowfallCm} cm/h · {pt.windChillC} °C
                  </span>
                  <span className="fg-tabular font-mono font-semibold text-emerald-accent">
                    {pt.riskIndex.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onRunPrediction}
            className="fg-focus-ring mt-4 h-10 w-full rounded-[var(--radius-sm)] bg-action text-[13px] font-semibold text-on-action hover:bg-action-hover"
          >
            Re-run 72h Winter Risk Inference
          </button>
        </section>
      </div>
    );
  }

  if (view === 'incidents') {
    const filtered = incidents.filter((inc) => {
      const matchesSeverity =
        severityFilter === 'All' || inc.riskLevel === severityFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        inc.title.toLowerCase().includes(q) ||
        inc.corridor.toLowerCase().includes(q) ||
        inc.id.toLowerCase().includes(q);
      return matchesSeverity && matchesQuery;
    });

    return (
      <section className="fg-glass-card rounded-[var(--radius-lg)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[18px] font-semibold text-ink-primary">
              Toronto Winter Emergency Incident Log
            </h1>
            <p className="text-[12px] text-ink-muted">
              Click any incident row to inspect corridor telemetry and dispatch units
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <MagnifyingGlass
                size={14}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search corridor or ID..."
                aria-label="Filter incidents"
                className="fg-focus-ring h-9 rounded-[var(--radius-sm)] border border-strong bg-elevated pr-3 pl-8 text-[12px] text-ink-primary placeholder:text-ink-muted"
              />
            </div>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as RiskLevel | 'All')}
              aria-label="Filter by severity"
              className="fg-focus-ring h-9 rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[12px] text-ink-primary"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Moderate">Moderate</option>
              <option value="Low">Low</option>
            </select>

            <button
              type="button"
              onClick={onOpenAlertModal}
              className="fg-focus-ring h-9 rounded-[var(--radius-sm)] bg-sev-critical-solid px-3 text-[12px] font-semibold text-white hover:opacity-90"
            >
              + Raise Alert
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-subtle">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-subtle bg-elevated font-mono text-[11px] text-ink-muted uppercase">
              <tr>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Incident</th>
                <th className="px-4 py-2.5">Corridor</th>
                <th className="px-4 py-2.5">Assigned</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {filtered.map((inc) => (
                <tr
                  key={inc.id}
                  onClick={() => onSelectIncident(inc)}
                  className="cursor-pointer transition-colors hover:bg-hover"
                >
                  <td className="px-4 py-3 font-mono text-[12px] text-emerald-accent">
                    {inc.id}
                  </td>
                  <td className="px-4 py-3 font-medium text-ink-primary">
                    {inc.title}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{inc.corridor}</td>
                  <td className="px-4 py-3 font-mono text-[12px] text-ink-secondary">
                    {inc.assignedUnitId ?? 'Unassigned'}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{inc.status}</td>
                  <td className="px-4 py-3 text-right">
                    <StatusBadge
                      variant={
                        inc.riskLevel === 'High' || inc.riskLevel === 'Critical'
                          ? 'critical'
                          : inc.riskLevel === 'Moderate'
                            ? 'high'
                            : 'nominal'
                      }
                      code={inc.riskLevel.toUpperCase()}
                      label={inc.reportedAgo}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (view === 'resources') {
    const showWarming = activeModule === 'warming-centres';

    return (
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectModule('plow-salt-fleet')}
            aria-pressed={!showWarming}
            className={`fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium transition-colors ${
              !showWarming
                ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
            }`}
          >
            <Truck size={14} aria-hidden="true" />
            <span>Plow &amp; Salt Fleet</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectModule('warming-centres')}
            aria-pressed={showWarming}
            className={`fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-[12px] font-medium transition-colors ${
              showWarming
                ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
            }`}
          >
            <Buildings size={14} aria-hidden="true" />
            <span>Warming Centres</span>
          </button>
        </div>

        {!showWarming ? (
          <section className="fg-glass-card rounded-[var(--radius-lg)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Truck size={20} className="text-emerald-accent" aria-hidden="true" />
                <div>
                  <h1 className="text-[18px] font-semibold text-ink-primary">
                    Plow &amp; Salt Fleet Resources
                  </h1>
                  <p className="text-[12px] text-ink-muted">
                    Active municipal deployment and depot readiness across Toronto corridors
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenDeployModal}
                className="fg-focus-ring h-9 rounded-[var(--radius-sm)] bg-action px-3.5 text-[12px] font-semibold text-on-action hover:bg-action-hover"
              >
                Deploy Fleet Unit
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {fleet.map((unit) => (
                <div
                  key={unit.id}
                  className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[13px] font-semibold text-ink-primary">
                      {unit.callSign}
                    </span>
                    <StatusBadge
                      variant={unit.status === 'Available' ? 'nominal' : 'advisory'}
                      code={unit.status.toUpperCase()}
                      label={`${unit.saltPct}%`}
                    />
                  </div>
                  <div className="mt-1.5 text-[12px] text-ink-secondary">{unit.type}</div>
                  <div className="mt-1 font-mono text-[11px] text-ink-muted">
                    {unit.corridor}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="fg-glass-card rounded-[var(--radius-lg)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Buildings size={20} className="text-emerald-accent" aria-hidden="true" />
                <div>
                  <h1 className="text-[18px] font-semibold text-ink-primary">
                    City of Toronto Warming Centres
                  </h1>
                  <p className="text-[12px] text-ink-muted">
                    Extreme cold response shelter occupancy and regional availability (Sample data)
                  </p>
                </div>
              </div>
              <StatusBadge variant="advisory" code="SAMPLE" label="Shelter feed" />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {WARMING_CENTRES.map((wc) => {
                const pct = Math.round((wc.occupied / wc.capacity) * 100);
                return (
                  <div
                    key={wc.id}
                    className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-ink-primary">
                        {wc.name}
                      </span>
                      <StatusBadge
                        variant={wc.status === 'Near Capacity' ? 'high' : 'nominal'}
                        code={`${pct}%`}
                        label={wc.status}
                      />
                    </div>
                    <div className="mt-1 text-[12px] text-ink-secondary">
                      {wc.address} · {wc.area}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[12px]">
                      <span className="font-mono text-ink-muted">
                        Occupancy: {wc.occupied} / {wc.capacity} beds
                      </span>
                      <span className="font-mono text-emerald-accent">
                        {wc.capacity - wc.occupied} open
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-frame">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct >= 85 ? '#F97316' : '#22C55E',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  // Reports view
  const handleDownloadJson = () => {
    const payload = JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        region: 'Toronto, ON',
        incidents,
        fleet,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'frostguard-toronto-shift-report.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="fg-glass-card rounded-[var(--radius-lg)] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[18px] font-semibold text-ink-primary">
            Winter Operations Shift Reports
          </h1>
          <p className="text-[12px] text-ink-muted">
            Export current Toronto winter risk telemetry, active dispatches, and fleet logs
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadJson}
          className="fg-focus-ring inline-flex h-9 items-center gap-2 rounded-[var(--radius-sm)] bg-action px-3.5 text-[12px] font-semibold text-on-action hover:bg-action-hover"
        >
          <DownloadSimple size={15} aria-hidden="true" />
          <span>Export Shift JSON</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-4">
          <div className="text-[12px] text-ink-muted">Logged Incidents</div>
          <div className="fg-tabular mt-1 text-[24px] font-bold text-ink-primary">
            {incidents.length}
          </div>
        </div>
        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-4">
          <div className="text-[12px] text-ink-muted">Deployed Fleet Units</div>
          <div className="fg-tabular mt-1 text-[24px] font-bold text-emerald-accent">
            {fleet.filter((u) => u.status === 'Deployed').length}
          </div>
        </div>
        <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-4">
          <div className="text-[12px] text-ink-muted">Peak 72h Risk Index</div>
          <div className="fg-tabular mt-1 text-[24px] font-bold text-ink-primary">
            {forecast[forecast.length - 1]?.riskIndex.toFixed(2)}
          </div>
        </div>
      </div>
    </section>
  );
}
