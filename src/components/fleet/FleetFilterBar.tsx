import type { ComponentType } from 'react';
import {
  ArrowCounterClockwise,
  Drop,
  MagnifyingGlass,
  Snowflake,
  Wrench,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import { FLEET_AREAS, VEHICLE_TYPES } from '@/data/fleetData';
import {
  FLEET_STATUS_ORDER,
  FLEET_STATUS_VISUALS,
} from '@/services/fleetPresentation';
import type {
  FleetFilterState,
  FleetVehicleStatus,
  VehicleType,
} from '@/types/fleet';

interface FleetFilterBarProps {
  filters: FleetFilterState;
  activeFilterCount: number;
  statusCounts: Record<FleetVehicleStatus, number>;
  shownCount: number;
  totalCount: number;
  onToggleStatus: (status: FleetVehicleStatus) => void;
  onToggleType: (type: VehicleType) => void;
  onAreaChange: (area: FleetFilterState['area']) => void;
  onSearchChange: (query: string) => void;
  onReset: () => void;
}

const TYPE_ICONS: Record<VehicleType, ComponentType<IconProps>> = {
  Snowplow: Snowflake,
  'Salt Truck': Drop,
  'Brine Tanker': Drop,
  Maintenance: Wrench,
};

export function FleetFilterBar({
  filters,
  activeFilterCount,
  statusCounts,
  shownCount,
  totalCount,
  onToggleStatus,
  onToggleType,
  onAreaChange,
  onSearchChange,
  onReset,
}: FleetFilterBarProps) {
  return (
    <section
      aria-label="Fleet filters and search"
      className="fg-glass-card rounded-[var(--radius-lg)] p-3.5 sm:p-4"
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <MagnifyingGlass
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              value={filters.searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search unit ID, operator, depot, plate, route..."
              aria-label="Search fleet by unit, operator, depot, plate or route"
              className="fg-focus-ring h-9 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated pr-3 pl-8 text-[12px] text-ink-primary placeholder:text-ink-muted"
            />
          </div>

          <div className="lg:col-span-4">
            <select
              aria-label="Filter fleet by Toronto area"
              value={filters.area}
              onChange={(event) =>
                onAreaChange(
                  event.target.value as FleetFilterState['area'],
                )
              }
              className="fg-focus-ring h-9 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[12px] text-ink-primary"
            >
              <option value="All">Area: All Toronto</option>
              {FLEET_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 lg:col-span-3 lg:justify-end">
            <span className="font-mono text-[11px] text-ink-muted">
              {shownCount}/{totalCount} units
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={onReset}
                className="fg-focus-ring inline-flex h-9 shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[12px] font-medium text-ink-primary hover:bg-hover"
              >
                <ArrowCounterClockwise size={13} aria-hidden="true" />
                <span>Reset ({activeFilterCount})</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-subtle pt-2.5">
          <span className="mr-1 font-mono text-[10px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Status
          </span>
          {FLEET_STATUS_ORDER.map((status) => {
            const visual = FLEET_STATUS_VISUALS[status];
            const active = filters.statuses.includes(status);
            return (
              <button
                key={status}
                type="button"
                onClick={() => onToggleStatus(status)}
                aria-pressed={active}
                className={`fg-focus-ring inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-emerald-border bg-emerald-tint text-ink-primary'
                    : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: visual.hex }}
                />
                <span>{status}</span>
                <span className="font-mono text-[10px] text-ink-muted">
                  {statusCounts[status]}
                </span>
              </button>
            );
          })}

          <span className="mx-1 hidden h-4 w-px bg-subtle sm:inline-block" aria-hidden="true" />

          <span className="mr-1 font-mono text-[10px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Type
          </span>
          {VEHICLE_TYPES.map((type) => {
            const Icon = TYPE_ICONS[type];
            const active = filters.types.includes(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => onToggleType(type)}
                aria-pressed={active}
                className={`fg-focus-ring inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-emerald-border bg-emerald-tint text-ink-primary'
                    : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
                }`}
              >
                <Icon size={11} aria-hidden="true" />
                <span>{type}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
