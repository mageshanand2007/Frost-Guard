import type { ComponentType } from 'react';
import {
  Buildings,
  ClockCounterClockwise,
  Command,
  Lightning,
  MapTrifold,
  Truck,
  X,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import type { NavRoute, WorkspaceViewId } from '@/types/shell';

interface NavRailProps {
  routes: NavRoute[];
  activeView: WorkspaceViewId;
  onSelectView: (view: WorkspaceViewId) => void;
  expanded: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const ROUTE_ICONS: Record<WorkspaceViewId, ComponentType<IconProps>> = {
  overview: Command,
  'corridor-map': MapTrifold,
  'fleet-dispatch': Truck,
  'warming-centres': Buildings,
  'hydro-grid': Lightning,
  'incident-log': ClockCounterClockwise,
};

function NavList({
  routes,
  activeView,
  onSelectView,
  showLabels,
}: {
  routes: NavRoute[];
  activeView: WorkspaceViewId;
  onSelectView: (view: WorkspaceViewId) => void;
  showLabels: boolean;
}) {
  return (
    <ul className="flex flex-col gap-1 p-2" role="list">
      {routes.map((route) => {
        const Icon = ROUTE_ICONS[route.id];
        const isActive = route.id === activeView;

        return (
          <li key={route.id}>
            <button
              type="button"
              onClick={() => onSelectView(route.id)}
              aria-current={isActive ? 'page' : undefined}
              title={showLabels ? undefined : `${route.label} (${route.shortCode})`}
              className={`fg-focus-ring relative flex min-h-[40px] w-full items-center gap-3 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] ${
                isActive
                  ? 'bg-selected text-ink-primary'
                  : 'text-ink-secondary hover:bg-hover hover:text-ink-primary'
              } ${showLabels ? 'justify-start' : 'justify-center'}`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 bottom-1.5 left-0 w-[2px] rounded-r-[var(--radius-xs)] bg-ice"
                />
              )}
              <Icon
                size={20}
                weight="regular"
                aria-hidden="true"
                className={isActive ? 'shrink-0 text-ice' : 'shrink-0'}
              />
              {showLabels && (
                <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                  <span className="truncate">{route.label}</span>
                  <span className="font-mono text-[10px] text-ink-muted">
                    {route.shortCode}
                  </span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function NavRail({
  routes,
  activeView,
  onSelectView,
  expanded,
  mobileOpen,
  onCloseMobile,
}: NavRailProps) {
  return (
    <>
      {/* Desktop persistent navigation rail */}
      <aside
        aria-label="Primary operations navigation"
        className={`hidden shrink-0 flex-col justify-between border-r border-subtle bg-frame transition-[width] duration-[var(--duration-normal)] ease-[var(--ease-standard)] lg:flex ${
          expanded
            ? 'w-[var(--nav-rail-expanded)]'
            : 'w-[var(--nav-rail-collapsed)]'
        }`}
      >
        <nav aria-label="Operations modules">
          <NavList
            routes={routes}
            activeView={activeView}
            onSelectView={onSelectView}
            showLabels={expanded}
          />
        </nav>

        <div className="border-t border-subtle px-3 py-2.5">
          {expanded ? (
            <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted">
              <span>SHELL v0.1</span>
              <span>CA-ON-TOR</span>
            </div>
          ) : (
            <div
              className="text-center font-mono text-[10px] text-ink-muted"
              title="Toronto Operations Shell"
            >
              TOR
            </div>
          )}
        </div>
      </aside>

      {/* Mobile / Tablet slide-over navigation drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[var(--z-overlay)] flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Operations navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[260px] max-w-[82vw] flex-col justify-between border-r border-strong bg-frame shadow-[var(--shadow-overlay)]">
            <div>
              <div className="flex h-[var(--topbar-height)] items-center justify-between border-b border-subtle px-3">
                <span className="font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">
                  Operations Modules
                </span>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="fg-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] text-ink-secondary hover:bg-hover hover:text-ink-primary"
                >
                  <X size={18} weight="regular" aria-hidden="true" />
                </button>
              </div>
              <nav aria-label="Mobile operations modules">
                <NavList
                  routes={routes}
                  activeView={activeView}
                  onSelectView={(view) => {
                    onSelectView(view);
                    onCloseMobile();
                  }}
                  showLabels
                />
              </nav>
            </div>
            <div className="border-t border-subtle px-3 py-3 font-mono text-[11px] text-ink-muted">
              Toronto Winter Ops · Shell Ready
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
