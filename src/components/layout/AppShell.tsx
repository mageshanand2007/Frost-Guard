import { useCallback, useEffect, useRef, useState } from 'react';
import { NAV_ROUTES } from '@/app/navigation';
import {
  DeployFleetModal,
  RaiseAlertModal,
} from '@/components/dashboard/ActionModals';
import { AlertSummaryCard } from '@/components/dashboard/AlertSummaryCard';
import { HeroSection } from '@/components/dashboard/HeroSection';
import { IncidentDetailDrawer } from '@/components/dashboard/IncidentDetailDrawer';
import { KpiCardRow } from '@/components/dashboard/KpiCardRow';
import { QuickActionsCard } from '@/components/dashboard/QuickActionsCard';
import { RecentIncidentsCard } from '@/components/dashboard/RecentIncidentsCard';
import { RiskForecastCard } from '@/components/dashboard/RiskForecastCard';
import { SystemStatusCard } from '@/components/dashboard/SystemStatusCard';
import { FrostBackdrop } from '@/components/layout/FrostBackdrop';
import { NavRail } from '@/components/layout/NavRail';
import { TopBar } from '@/components/layout/TopBar';
import { LiveMapPage } from '@/features/live-map/LiveMapPage';
import { useOperationalData } from '@/data/OperationalDataProvider';
import { BASE_FORECAST_72H } from '@/data/torontoOperations';
import { OperationsSubViews } from '@/features/workspace/OperationsSubViews';
import { useTheme } from '@/hooks/useTheme';
import type {
  OperationsModuleId,
  WinterIncident,
  WorkspaceViewId,
} from '@/types/shell';

const MODULE_LINKS: { id: OperationsModuleId; label: string }[] = [
  { id: 'command-overview', label: 'Command Overview' },
  { id: 'live-map', label: 'Live Map' },
  { id: 'corridor-map', label: 'Corridor Map' },
  { id: 'plow-salt-fleet', label: 'Plow & Salt Fleet' },
  { id: 'warming-centres', label: 'Warming Centres' },
  { id: 'hydro-infra', label: 'Hydro & Infra' },
  { id: 'incident-log', label: 'Incident Log' },
];

export function AppShell() {
  const { theme, preference, setPreference } = useTheme();
  const [activeView, setActiveView] = useState<WorkspaceViewId>('dashboard');
  const [activeModule, setActiveModule] =
    useState<OperationsModuleId>('command-overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavTriggerRef = useRef<HTMLButtonElement>(null);

  // Operational state (initialized with realistic Toronto winter telemetry)
  // Shared operational data: Supabase-backed with seed fallback (see OperationalDataProvider)
  const ops = useOperationalData();
  const { weather, incidents, forecast, subsystems, sensors } = ops;
  const fleet = ops.fleetUnits;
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
    else if (view === 'live-map') setActiveModule('live-map');
    else if (view === 'monitoring') setActiveModule('corridor-map');
    else if (view === 'resources') setActiveModule('plow-salt-fleet');
    else if (view === 'incidents') setActiveModule('incident-log');
  }, []);

  const navigateToModule = useCallback((module: OperationsModuleId) => {
    setActiveModule(module);
    if (module === 'command-overview') setActiveView('dashboard');
    else if (module === 'live-map') setActiveView('live-map');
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

  useEffect(() => {
    if (ops.error) setStatusNotice(ops.error);
  }, [ops.error]);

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
    void ops.saveRecord('incidents', newInc);
    void ops
      .raiseAlert({
        id: `ALR-${newInc.id}`,
        title: newInc.title,
        corridor: newInc.corridor,
        riskLevel: newInc.riskLevel,
        channel: 'Internal',
        incidentId: newInc.id,
      })
      .then((result) => {
        // The incident is always logged. Only the alert can be a duplicate or fail.
        if (!result.ok) {
          setStatusNotice(`Incident ${newInc.id} logged. Alert not added: ${result.message ?? 'unknown error'}.`);
        }
      });
    setUnreadCount((c) => c + 1);
    if (draft.riskLevel === 'Critical' || draft.riskLevel === 'High') {
      void ops.saveWeather({ ...weather, riskLevel: draft.riskLevel });
    }
    setStatusNotice(`Alert ${newInc.id} logged for ${newInc.corridor}.`);
  };

  const handleRunPrediction = () => {
    setPredictionRunning(true);
    window.setTimeout(() => {
      const nextForecast = forecast.map((pt, idx) => {
        const delta = idx >= 4 ? 0.03 : 0.02;
        const nextRisk = Math.min(0.95, Number((pt.riskIndex + delta).toFixed(2)));
        return {
          ...pt,
          riskIndex:
            pt.riskIndex >= 0.88 ? BASE_FORECAST_72H[idx].riskIndex : nextRisk,
        };
      });
      void ops.saveForecast(nextForecast);
      setPredictionRunning(false);
      setLastPredictionLabel('Updated just now');
      setStatusNotice('72-hour Toronto winter risk model recalculated.');
    }, 350);
  };

  const handleDeployUnit = (unitId: string, incidentId: string) => {
    const targetInc = incidents.find((i) => i.id === incidentId);
    const unit = fleet.find((u) => u.id === unitId);
    if (unit) {
      void ops.saveRecord('fleetUnits', {
        ...unit,
        status: 'Deployed',
        corridor: targetInc?.corridor ?? unit.corridor,
      });
    }
    if (targetInc) {
      void ops.saveRecord('incidents', {
        ...targetInc,
        assignedUnitId: unitId,
        status: 'Dispatched',
      });
    }
    setStatusNotice(`${unitId} dispatched to ${incidentId}.`);
  };

  const handleUpdateIncidentStatus = (
    id: string,
    status: WinterIncident['status'],
  ) => {
    const inc = incidents.find((i) => i.id === id);
    if (inc) void ops.saveRecord('incidents', { ...inc, status });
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

  const openIncidentsCount = incidents.filter((i) => i.status !== 'Contained').length;
  const severeIncidentsCount = incidents.filter(
    (i) =>
      i.status !== 'Contained' &&
      (i.riskLevel === 'High' || i.riskLevel === 'Critical'),
  ).length;
  const deployedUnitsCount = fleet.filter((u) => u.status === 'Deployed').length;

  return (
    <div className="relative flex min-h-screen flex-col bg-canvas text-ink-primary">
      <FrostBackdrop />

      <a
        href="#main-workspace"
        className="fg-sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[var(--z-modal)] focus:rounded-[var(--radius-sm)] focus:bg-action focus:px-3 focus:py-2 focus:text-[13px] focus:font-medium focus:text-on-action"
      >
        Skip to main dashboard
      </a>

      <div className="fg-app-layer flex min-h-screen flex-col">
      <TopBar
        routes={NAV_ROUTES}
        onRaiseAlert={() => setRaiseAlertOpen(true)}
        activeView={activeView}
        onSelectView={navigateToView}
        themePreference={preference}
        onChangeTheme={setPreference}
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
        className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-3 pt-4 pb-10 outline-none sm:px-6 sm:pt-5 lg:pb-[16vh]"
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
            <HeroSection
              weather={weather}
              activeIncidentsCount={openIncidentsCount}
              criticalIncidentsCount={severeIncidentsCount}
              fleetDeployedCount={deployedUnitsCount}
              fleetTotalCount={fleet.length}
              avgRiskIndex={avgRisk}
              onNavigate={navigateToView}
            />

            <KpiCardRow
              activeIncidentsCount={openIncidentsCount}
              highRiskCorridorsCount={
                ops.corridors.filter((c) => c.riskLevel === 'High' || c.riskLevel === 'Critical').length
              }
              sensorsOnlineCount={1248}
              sensorsUptimePct="99.2%"
              corridorsMonitoredLabel="5,600 km"
              avgRiskIndex={avgRisk}
              overallRiskLevel={weather.riskLevel}
              onNavigate={navigateToView}
            />

            <AlertSummaryCard alerts={ops.alerts} onNavigate={navigateToView} />

            {/* Command Overview grid (interactive map lives on the Live Map page) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <RiskForecastCard
                  points={forecast}
                  lastRunLabel={lastPredictionLabel}
                />
              </div>
              <div className="lg:col-span-5">
                <RecentIncidentsCard
                  incidents={incidents}
                  onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
                  onViewAll={() => navigateToModule('incident-log')}
                />
              </div>
              <div className="lg:col-span-5">
                <SystemStatusCard subsystems={subsystems} />
              </div>
              <div className="lg:col-span-7">
                <QuickActionsCard
                  onRaiseAlert={() => setRaiseAlertOpen(true)}
                  onRunPrediction={handleRunPrediction}
                  onDeployFleet={() => setDeployModalOpen(true)}
                  predictionRunning={predictionRunning}
                />
              </div>
            </div>
          </>
        ) : activeView === 'live-map' ? (
          <LiveMapPage
            theme={theme}
            incidents={incidents}
            fleet={fleet}
            selectedIncidentId={selectedIncidentId}
            onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
            onOpenCorridorMonitor={() => navigateToModule('corridor-map')}
            onNavigate={navigateToView}
          />
        ) : (
          <OperationsSubViews
            view={activeView}
            activeModule={activeModule}
            theme={theme}
            incidents={incidents}
            forecast={forecast}
            sensors={sensors}
            fleet={fleet}
            selectedIncidentId={selectedIncidentId}
            lastPredictionLabel={lastPredictionLabel}
            onSelectModule={navigateToModule}
            onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
            onRunPrediction={handleRunPrediction}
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
                (mod.id === 'live-map' && activeView === 'live-map') ||
                (activeView !== 'dashboard' &&
                  activeView !== 'live-map' &&
                  activeModule === mod.id);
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
      </div>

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
