import { useEffect, useState } from 'react';
import { KPI_SLOTS, NAV_ROUTES } from '@/app/navigation';
import { KpiStatusStrip } from '@/components/layout/KpiStatusStrip';
import { NavRail } from '@/components/layout/NavRail';
import { TopBar } from '@/components/layout/TopBar';
import { WorkspaceShell } from '@/features/workspace/WorkspaceShell';
import { useTheme } from '@/hooks/useTheme';
import type { WorkspaceViewId } from '@/types/shell';

export function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const [activeView, setActiveView] = useState<WorkspaceViewId>('overview');
  const [navExpanded, setNavExpanded] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeRoute =
    NAV_ROUTES.find((route) => route.id === activeView) ?? NAV_ROUTES[0];

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      <a
        href="#main-workspace"
        className="fg-sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[var(--z-modal)] focus:rounded-[var(--radius-sm)] focus:bg-action focus:px-3 focus:py-2 focus:text-[13px] focus:font-medium focus:text-on-action"
      >
        Skip to main operations workspace
      </a>

      <TopBar
        theme={theme}
        onToggleTheme={toggleTheme}
        navExpanded={navExpanded}
        onToggleDesktopNav={() => setNavExpanded((prev) => !prev)}
        onOpenMobileNav={() => setMobileNavOpen(true)}
      />

      <div className="flex min-h-[calc(100vh-var(--topbar-height))] flex-1">
        <NavRail
          routes={NAV_ROUTES}
          activeView={activeView}
          onSelectView={setActiveView}
          expanded={navExpanded}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <main
          id="main-workspace"
          tabIndex={-1}
          className="flex min-w-0 flex-1 flex-col outline-none"
        >
          <KpiStatusStrip slots={KPI_SLOTS} />
          <WorkspaceShell activeRoute={activeRoute} />
        </main>
      </div>
    </div>
  );
}
