import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Funnel,
  Info,
  ListBullets,
  MapTrifold,
  SlidersHorizontal,
  X,
} from '@phosphor-icons/react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { NavRoute } from '@/types/shell';

interface WorkspaceShellProps {
  activeRoute: NavRoute;
}

export function WorkspaceShell({ activeRoute }: WorkspaceShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    window.requestAnimationFrame(() => {
      drawerTriggerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, closeDrawer]);

  return (
    <div className="relative flex flex-1 flex-col gap-2 p-2 sm:p-3">
      {/* Workspace View Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-subtle bg-surface px-3 py-2">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-[18px] leading-6 font-semibold tracking-[-0.015em] text-ink-primary sm:text-[20px] sm:leading-7">
              {activeRoute.label}
            </h1>
            <span className="shrink-0 rounded-[var(--radius-xs)] border border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-ice">
              {activeRoute.shortCode}
            </span>
          </div>
          <p className="truncate text-[13px] text-ink-muted">
            {activeRoute.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            variant="advisory"
            code="SHELL"
            label="Module pending"
          />
          <button
            ref={drawerTriggerRef}
            type="button"
            onClick={() => (drawerOpen ? closeDrawer() : setDrawerOpen(true))}
            aria-expanded={drawerOpen}
            aria-controls="contextual-detail-drawer"
            className="fg-focus-ring inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[12px] font-medium text-ink-primary transition-colors duration-[var(--duration-fast)] hover:bg-hover sm:h-8"
          >
            <Info size={15} weight="regular" aria-hidden="true" className="text-ice" />
            <span>{drawerOpen ? 'Hide Detail Drawer' : 'Detail Drawer'}</span>
          </button>
        </div>
      </div>

      {/* Responsive 12-Column Split Workspace */}
      <div className="grid flex-1 grid-cols-1 gap-2 lg:grid-cols-12">
        {/* Primary Geospatial / Telemetry Frame (7–8 cols) */}
        <section
          aria-labelledby="primary-workspace-heading"
          className="flex min-h-[300px] min-w-0 flex-col rounded-[var(--radius-sm)] border border-subtle bg-surface lg:col-span-7 xl:col-span-8"
        >
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-subtle bg-elevated px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <MapTrifold
                size={16}
                weight="regular"
                aria-hidden="true"
                className="shrink-0 text-ice"
              />
              <h2
                id="primary-workspace-heading"
                className="truncate text-[13px] leading-[18px] font-semibold tracking-[0.04em] text-ink-primary uppercase"
              >
                Toronto Spatial &amp; Telemetry Canvas
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled
                className="inline-flex h-7 cursor-not-allowed items-center gap-1.5 rounded-[var(--radius-sm)] border border-subtle bg-surface px-2 text-[12px] font-medium text-ink-muted opacity-70"
              >
                <SlidersHorizontal size={14} weight="regular" aria-hidden="true" />
                <span>Layers</span>
              </button>
              <span className="font-mono text-[11px] text-ink-muted">
                43.6532° N, 79.3832° W
              </span>
            </div>
          </header>

          <div className="flex flex-1 flex-col items-center justify-center bg-frame/40 p-4 text-center sm:p-6">
            <div className="w-full max-w-md rounded-[var(--radius-sm)] border border-subtle bg-surface p-5">
              <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-strong bg-elevated text-ice">
                <MapTrifold size={20} weight="regular" aria-hidden="true" />
              </div>
              <p className="text-[14px] font-semibold text-ink-primary">
                Primary Operations Canvas Ready
              </p>
              <p className="mt-1 text-[13px] leading-[18px] text-ink-secondary">
                Reserved for the {activeRoute.label} module (Gardiner / DVP / Hwy
                401 corridor geometry, ECCC weather radar, and live sensor
                overlays).
              </p>
              <p className="mt-3 font-mono text-[11px] text-ink-muted">
                STATUS: NO LIVE DATA FEED CONNECTED
              </p>
            </div>
          </div>
        </section>

        {/* Secondary Dispatch Queue / Data Table Frame (4–5 cols) */}
        <section
          aria-labelledby="queue-workspace-heading"
          className="flex min-h-[280px] min-w-0 flex-col rounded-[var(--radius-sm)] border border-subtle bg-surface lg:col-span-5 xl:col-span-4"
        >
          <header className="flex items-center justify-between gap-2 border-b border-subtle bg-elevated px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <ListBullets
                size={16}
                weight="regular"
                aria-hidden="true"
                className="shrink-0 text-ice"
              />
              <h2
                id="queue-workspace-heading"
                className="truncate text-[13px] leading-[18px] font-semibold tracking-[0.04em] text-ink-primary uppercase"
              >
                Dispatch Queue &amp; Log
              </h2>
            </div>

            <button
              type="button"
              disabled
              className="inline-flex h-7 shrink-0 cursor-not-allowed items-center gap-1 rounded-[var(--radius-sm)] border border-subtle bg-surface px-2 text-[12px] font-medium text-ink-muted opacity-70"
            >
              <Funnel size={13} weight="regular" aria-hidden="true" />
              <span>Filter</span>
            </button>
          </header>

          {/* Column Header Skeleton */}
          <div
            aria-hidden="true"
            className="grid grid-cols-12 border-b border-subtle bg-elevated/60 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.04em] text-ink-muted uppercase"
          >
            <span className="col-span-4">Incident ID</span>
            <span className="col-span-5">Corridor / Ward</span>
            <span className="col-span-3 text-right">Severity</span>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <p className="text-[13px] font-semibold text-ink-primary">
              Queue Awaiting Dispatch Stream
            </p>
            <p className="mt-1 max-w-xs text-[12px] leading-[18px] text-ink-muted">
              No synthetic or placeholder incidents are populated. Connect the
              CAD / 311 ingestion service to render prioritized rows.
            </p>
          </div>
        </section>
      </div>

      {/* Contextual Detail Drawer Scaffold (440px) */}
      {drawerOpen && (
        <aside
          id="contextual-detail-drawer"
          role="region"
          aria-label="Contextual detail drawer"
          className="fixed top-[var(--topbar-height)] right-0 bottom-0 z-[var(--z-drawer)] flex w-full max-w-[var(--drawer-width)] flex-col border-l border-strong bg-surface shadow-[var(--shadow-overlay)]"
        >
          <div className="flex items-center justify-between border-b border-subtle bg-elevated px-4 py-3">
            <div>
              <span className="font-mono text-[11px] font-medium text-ink-muted uppercase">
                Contextual Inspector
              </span>
              <h2 className="text-[15px] font-semibold text-ink-primary">
                No Record Selected
              </h2>
            </div>
            <button
              ref={drawerCloseRef}
              type="button"
              onClick={closeDrawer}
              aria-label="Close contextual detail drawer"
              className="fg-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] border border-subtle bg-surface text-ink-secondary hover:bg-hover hover:text-ink-primary sm:h-9 sm:w-9"
            >
              <X size={16} weight="regular" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-4 text-[13px] text-ink-secondary">
            <div className="rounded-[var(--radius-sm)] border border-subtle bg-elevated p-3">
              <p className="font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                Drawer Contract (440px)
              </p>
              <p className="mt-1.5 leading-[18px]">
                Select an incident, corridor alert, or fleet unit once
                operational modules are wired to inspect dispatch metadata, SOP
                checklists, and audit logs without leaving the map view.
              </p>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
