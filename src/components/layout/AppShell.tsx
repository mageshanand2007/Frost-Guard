import { useCallback, useEffect, useRef, useState } from 'react';
import { NAV_ROUTES } from '@/app/navigation';
import {
  DeployFleetModal,
  RaiseAlertModal,
} from '@/components/dashboard/ActionModals';
import { HeroSection } from '@/components/dashboard/HeroSection';
import { IncidentDetailDrawer } from '@/components/dashboard/IncidentDetailDrawer';
import { KpiCardRow } from '@/components/dashboard/KpiCardRow';
import { QuickActionsCard } from '@/components/dashboard/QuickActionsCard';
import { RecentIncidentsCard } from '@/components/dashboard/RecentIncidentsCard';
import { RiskForecastCard } from '@/components/dashboard/RiskForecastCard';
import { SystemStatusCard } from '@/components/dashboard/SystemStatusCard';
import { TorontoRiskMapCard } from '@/components/dashboard/TorontoRiskMapCard';
import { NavRail } from '@/components/layout/NavRail';
import { TopBar } from '@/components/layout/TopBar';
import {
  BASE_FORECAST_72H,
  INITIAL_FLEET,
  INITIAL_INCIDENTS,
  INITIAL_SENSORS,
  INITIAL_SUBSYSTEMS,
  INITIAL_WEATHER,
} from '@/data/torontoOperations';
import { OperationsSubViews } from '@/features/workspace/OperationsSubViews';
import { useTheme } from '@/hooks/useTheme';
import type {
  FleetUnit,
  ForecastPoint,
  OperationsModuleId,
  WeatherSummary,
  WinterIncident,
  WorkspaceViewId,
} from '@/types/shell';

const MODULE_LINKS: { id: OperationsModuleId; label: string }[] = [
  { id: 'command-overview', label: 'Command Overview' },
  { id: 'corridor-map', label: 'Corridor Map' },
  { id: 'plow-salt-fleet', label: 'Plow & Salt Fleet' },
  { id: 'warming-centres', label: 'Warming Centres' },
  { id: 'hydro-infra', label: 'Hydro & Infra' },
  { id: 'incident-log', label: 'Incident Log' },
];

export function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const [activeView, setActiveView] = useState<WorkspaceViewId>('dashboard');
  const [activeModule, setActiveModule] =
    useState<OperationsModuleId>('command-overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavTriggerRef = useRef<HTMLButtonElement>(null);

  // Operational state (initialized with realistic Toronto winter telemetry)
  const [weather, setWeather] = useState<WeatherSummary>(INITIAL_WEATHER);
  const [incidents, setIncidents] = useState<WinterIncident[]>(INITIAL_INCIDENTS);
  const [fleet, setFleet] = useState<FleetUnit[]>(INITIAL_FLEET);
  const [forecast, setForecast] = useState<ForecastPoint[]>(BASE_FORECAST_72H);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(2);

  // Modals & prediction status
  const [raiseAlertOpen, setRaiseAlertOpen] = useState(false);
  const [deployModalOpen, setDeployModalOpen] = useState(false);
  const [predictionRunning, setPredictionRunning] = useState(false);
  const [lastPredictionLabel, setLastPredictionLabel] = useState('Updated 4m ago');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const selectedIncident =
    incidents.find((inc) => inc.id === selectedIncidentId) ?? null;

  const navigateToView = useCallback((view: WorkspaceViewId) => {
    setActiveView(view);
    if (view === 'dashboard') setActiveModule('command-overview');
    else if (view === 'monitoring') setActiveModule('corridor-map');
    else if (view === 'resources') setActiveModule('plow-salt-fleet');
    else if (view === 'incidents') setActiveModule('incident-log');
  }, []);

  const navigateToModule = useCallback((module: OperationsModuleId) => {
    setActiveModule(module);
    if (module === 'command-overview') setActiveView('dashboard');
    else if (module === 'corridor-map' || module === 'hydro-infra') {
      setActiveView('monitoring');
    } else if (module === 'plow-salt-fleet' || module === 'warming-centres') {
      setActiveView('resources');
    } else if (module === 'incident-log') {
      setActiveView('incidents');
    }
  }, []);

  const closeMobileNav = useCallback(() => {
    setMobileNavOpen(false);
    window.requestAnimationFrame(() => {
      mobileNavTriggerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMobileNav();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen, closeMobileNav]);

  useEffect(() => {
    if (!statusNotice) return;
    const id = window.setTimeout(() => setStatusNotice(null), 4000);
    return () => window.clearTimeout(id);
  }, [statusNotice]);

  const handleCreateIncident = (
    draft: Omit<WinterIncident, 'id' | 'reportedAgo' | 'timestampEst'>,
  ) => {
    const nextNum = 420 + incidents.length;
    const newInc: WinterIncident = {
      ...draft,
      id: `TOR-26-0${nextNum}`,
      reportedAgo: 'Just now',
      timestampEst:
        new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/Toronto',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).format(new Date()) + ' EST',
      corridorId: 'COR-LKS',
      lat: 43.6365,
      lng: -79.4035,
    };
    setIncidents((prev) => [newInc, ...prev]);
    setUnreadCount((c) => c + 1);
    if (draft.riskLevel === 'Critical' || draft.riskLevel === 'High') {
      setWeather((w) => ({ ...w, riskLevel: draft.riskLevel }));
    }
    setStatusNotice(`Alert ${newInc.id} logged for ${newInc.corridor}.`);
  };

  const handleRunPrediction = () => {
    setPredictionRunning(true);
    window.setTimeout(() => {
      setForecast((prev) =>
        prev.map((pt, idx) => {
          const delta = idx >= 4 ? 0.03 : 0.02;
          const nextRisk = Math.min(0.95, Number((pt.riskIndex + delta).toFixed(2)));
          return {
            ...pt,
            riskIndex:
              pt.riskIndex >= 0.88 ? BASE_FORECAST_72H[idx].riskIndex : nextRisk,
          };
        }),
      );
      setPredictionRunning(false);
      setLastPredictionLabel('Updated just now');
      setStatusNotice('72-hour Toronto winter risk model recalculated.');
    }, 350);
  };

  const handleDeployUnit = (unitId: string, incidentId: string) => {
    const targetInc = incidents.find((i) => i.id === incidentId);
    setFleet((prev) =>
      prev.map((u) =>
        u.id === unitId
          ? {
              ...u,
              status: 'Deployed',
              corridor: targetInc?.corridor ?? u.corridor,
            }
          : u,
      ),
    );
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? { ...inc, assignedUnitId: unitId, status: 'Dispatched' }
          : inc,
      ),
    );
    setStatusNotice(`${unitId} dispatched to ${incidentId}.`);
  };

  const handleUpdateIncidentStatus = (
    id: string,
    status: WinterIncident['status'],
  ) => {
    setIncidents((prev) =>
      prev.map((inc) => (inc.id === id ? { ...inc, status } : inc)),
    );
    setStatusNotice(`${id} status updated to ${status}.`);
  };

  const handleAssignUnitFromDrawer = (incidentId: string, unitId: string) => {
    if (!unitId) return;
    handleDeployUnit(unitId, incidentId);
  };

  const avgRisk = (
    forecast.reduce((sum, pt) => sum + pt.riskIndex, 0) / forecast.length +
    0.13
  ).toFixed(2);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      <a
        href="#main-workspace"
        className="fg-sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[var(--z-modal)] focus:rounded-[var(--radius-sm)] focus:bg-action focus:px-3 focus:py-2 focus:text-[13px] focus:font-medium focus:text-on-action"
      >
        Skip to main dashboard
      </a>

      <TopBar
        routes={NAV_ROUTES}
        activeView={activeView}
        onSelectView={navigateToView}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenMobileNav={() => setMobileNavOpen(true)}
        mobileNavTriggerRef={mobileNavTriggerRef}
        incidents={incidents}
        unreadCount={unreadCount}
        onClearUnread={() => setUnreadCount(0)}
        onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
      />

      <NavRail
        routes={NAV_ROUTES}
        activeView={activeView}
        onSelectView={navigateToView}
        mobileOpen={mobileNavOpen}
        onCloseMobile={closeMobileNav}
      />

      <main
        id="main-workspace"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-3.5 px-3 py-3.5 outline-none sm:px-5 sm:py-4"
      >
        {/* Polite live operational status notice */}
        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between rounded-[var(--radius-md)] border border-emerald-border bg-emerald-tint px-4 py-2 text-[12px] font-medium text-ink-primary"
          >
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="ml-3 font-mono text-[11px] text-emerald-accent hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeView === 'dashboard' ? (
          <>
            <HeroSection weather={weather} theme={theme} />

            <KpiCardRow
              activeIncidentsCount={
                incidents.filter((i) => i.status !== 'Contained').length
              }
              highRiskCorridorsCount={12}
              sensorsOnlineCount={1248}
              sensorsUptimePct="99.2%"
              corridorsMonitoredLabel="5,600 km"
              avgRiskIndex={avgRisk}
              overallRiskLevel={weather.riskLevel}
              onNavigate={navigateToView}
            />

            {/* Main Dashboard Asymmetric Grid matching Reference */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
              {/* Left: Interactive Toronto Corridor Risk Map */}
              <div className="lg:col-span-5">
                <TorontoRiskMapCard
                  theme={theme}
                  incidents={incidents}
                  fleet={fleet}
                  selectedIncidentId={selectedIncidentId}
                  onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
                  onOpenCorridorMonitor={() => navigateToModule('corridor-map')}
                />
              </div>

              {/* Right: Forecast + Recent Incidents (top), System Status + Quick Actions (bottom) */}
              <div className="flex flex-col gap-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <RiskForecastCard
                    points={forecast}
                    lastRunLabel={lastPredictionLabel}
                  />
                  <RecentIncidentsCard
                    incidents={incidents}
                    onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
                    onViewAll={() => navigateToModule('incident-log')}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <SystemStatusCard subsystems={INITIAL_SUBSYSTEMS} />
                  <QuickActionsCard
                    onRaiseAlert={() => setRaiseAlertOpen(true)}
                    onRunPrediction={handleRunPrediction}
                    onDeployFleet={() => setDeployModalOpen(true)}
                    predictionRunning={predictionRunning}
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          <OperationsSubViews
            view={activeView}
            activeModule={activeModule}
            theme={theme}
            incidents={incidents}
            forecast={forecast}
            sensors={INITIAL_SENSORS}
            fleet={fleet}
            selectedIncidentId={selectedIncidentId}
            lastPredictionLabel={lastPredictionLabel}
            onSelectModule={navigateToModule}
            onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
            onRunPrediction={handleRunPrediction}
            onOpenDeployModal={() => setDeployModalOpen(true)}
            onOpenAlertModal={() => setRaiseAlertOpen(true)}
          />
        )}

        {/* Operations Modules Quick-Nav Bar */}
        <nav
          aria-label="Toronto emergency operations modules"
          className="fg-glass-card mt-auto flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] px-3.5 py-2.5"
        >
          <span className="font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Operations Modules
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {MODULE_LINKS.map((mod) => {
              const isCurrent =
                (mod.id === 'command-overview' && activeView === 'dashboard') ||
                (activeView !== 'dashboard' && activeModule === mod.id);
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => navigateToModule(mod.id)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`fg-focus-ring rounded-[var(--radius-xs)] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    isCurrent
                      ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                      : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
                  }`}
                >
                  {mod.label}
                </button>
              );
            })}
          </div>
        </nav>
      </main>

      <IncidentDetailDrawer
        incident={selectedIncident}
        fleet={fleet}
        onClose={() => setSelectedIncidentId(null)}
        onUpdateStatus={handleUpdateIncidentStatus}
        onAssignUnit={handleAssignUnitFromDrawer}
      />

      <RaiseAlertModal
        open={raiseAlertOpen}
        onClose={() => setRaiseAlertOpen(false)}
        onCreateIncident={handleCreateIncident}
      />

      <DeployFleetModal
        open={deployModalOpen}
        fleet={fleet}
        incidents={incidents}
        onClose={() => setDeployModalOpen(false)}
        onDeploy={handleDeployUnit}
      />
    </div>
  );
}
