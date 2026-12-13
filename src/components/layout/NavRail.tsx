import { useEffect, useRef } from 'react';
import type { ComponentType } from 'react';
import {
  Broadcast,
  FileText,
  House,
  MapTrifold,
  Stack,
  TrendUp,
  Warning,
  X,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import type { NavRoute, WorkspaceViewId } from '@/types/shell';

interface NavRailProps {
  routes: NavRoute[];
  activeView: WorkspaceViewId;
  onSelectView: (view: WorkspaceViewId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const ROUTE_ICONS: Record<WorkspaceViewId, ComponentType<IconProps>> = {
  dashboard: House,
  'live-map': MapTrifold,
  monitoring: Broadcast,
  prediction: TrendUp,
  incidents: Warning,
  resources: Stack,
  reports: FileText,
};

export function NavRail({
  routes,
  activeView,
  onSelectView,
  mobileOpen,
  onCloseMobile,
}: NavRailProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (mobileOpen) {
      closeButtonRef.current?.focus();
    }
  }, [mobileOpen]);

  if (!mobileOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[var(--z-overlay)] flex lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Operations navigation menu"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-[272px] max-w-[84vw] flex-col justify-between border-r border-strong bg-surface-solid shadow-[var(--shadow-overlay)]">
        <div>
          <div className="flex h-[var(--topbar-height)] items-center justify-between border-b border-subtle px-3">
            <span className="font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">
              FrostGuard Navigation
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="fg-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] text-ink-secondary hover:bg-hover hover:text-ink-primary"
            >
              <X size={18} weight="regular" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile operations modules" className="p-2">
            <ul className="flex flex-col gap-1" role="list">
              {routes.map((route) => {
                const Icon = ROUTE_ICONS[route.id];
                const isActive = route.id === activeView;

                return (
                  <li key={route.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectView(route.id);
                        onCloseMobile();
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`fg-focus-ring flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] border px-3 py-2 text-left text-[13px] font-medium transition-colors duration-[var(--duration-fast)] ${
                        isActive
                          ? 'border-emerald-border bg-emerald-tint text-ink-primary'
                          : 'border-transparent text-ink-secondary hover:bg-hover hover:text-ink-primary'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          size={18}
                          weight="regular"
                          aria-hidden="true"
                          className={
                            isActive ? 'text-emerald-accent' : 'text-ink-muted'
                          }
                        />
                        <span>{route.label}</span>
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted">
                        {route.shortCode}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="border-t border-subtle px-3 py-3 font-mono text-[11px] text-ink-muted">
          Toronto, ON · Winter Response Ops
        </div>
      </aside>
    </div>
  );
}
