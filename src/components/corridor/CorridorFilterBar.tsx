import { ArrowCounterClockwise, Funnel, MagnifyingGlass } from '@phosphor-icons/react';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import type {
  CorridorFilterState,
  GeographicArea,
  RoadCondition,
} from '@/types/corridor';
import type { RiskLevel, WinterIncident } from '@/types/shell';

interface CorridorFilterBarProps {
  filters: CorridorFilterState;
  activeFilterCount: number;
  onToggleRiskLevel: (level: RiskLevel) => void;
  onToggleRoadCondition: (condition: RoadCondition) => void;
  onToggleIncidentType: (category: WinterIncident['category']) => void;
  onToggleArea: (area: GeographicArea) => void;
  onSearchChange: (q: string) => void;
  onReset: () => void;
}

const RISK_LEVELS: RiskLevel[] = ['Low', 'Moderate', 'High', 'Critical'];

const ROAD_CONDITIONS: RoadCondition[] = [
  'Bare & Wet',
  'Slushy',
  'Snow-Covered',
  'Black Ice',
  'Icy / Restricted',
];

const INCIDENT_TYPES: WinterIncident['category'][] = [
  'Collision / Black Ice',
  'Plow Delay',
  'Visibility / Squall',
  'Hydro Icing',
  'Warming Surge',
];

const GEOGRAPHIC_AREAS: GeographicArea[] = [
  'Downtown / Waterfront',
  'Etobicoke',
  'Midtown / Don Valley',
  'North York',
  'Scarborough',
];

export function CorridorFilterBar({
  filters,
  activeFilterCount,
  onToggleRiskLevel,
  onToggleRoadCondition,
  onToggleIncidentType,
  onToggleArea,
  onSearchChange,
  onReset,
}: CorridorFilterBarProps) {
  return (
    <section
      aria-label="Corridor monitoring filters"
      className="fg-glass-card rounded-[var(--radius-lg)] p-3.5 sm:p-4"
    >
      <div className="flex flex-col gap-3">
        {/* Top Row: Search, Dropdown Filters & Reset */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-3">
            <MagnifyingGlass
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              value={filters.searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search corridor, area, condition..."
              aria-label="Search corridors"
              className="fg-focus-ring h-9 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated pr-3 pl-8 text-[12px] text-ink-primary placeholder:text-ink-muted"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="Filter by road condition"
              value={filters.roadConditions[0] ?? 'All'}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'All') {
                  filters.roadConditions.forEach((c) => onToggleRoadCondition(c));
                } else {
                  filters.roadConditions.forEach((c) => onToggleRoadCondition(c));
                  onToggleRoadCondition(val as RoadCondition);
                }
              }}
              className="fg-focus-ring h-9 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[12px] text-ink-primary"
            >
              <option value="All">Road Condition: All</option>
              {ROAD_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="Filter by incident type"
              value={filters.incidentTypes[0] ?? 'All'}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'All') {
                  filters.incidentTypes.forEach((t) => onToggleIncidentType(t));
                } else {
                  filters.incidentTypes.forEach((t) => onToggleIncidentType(t));
                  onToggleIncidentType(val as WinterIncident['category']);
                }
              }}
              className="fg-focus-ring h-9 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[12px] text-ink-primary"
            >
              <option value="All">Incident Type: All</option>
              {INCIDENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 lg:col-span-3">
            <select
              aria-label="Filter by Toronto geographic area"
              value={filters.areas[0] ?? 'All'}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'All') {
                  filters.areas.forEach((a) => onToggleArea(a));
                } else {
                  filters.areas.forEach((a) => onToggleArea(a));
                  onToggleArea(val as GeographicArea);
                }
              }}
              className="fg-focus-ring h-9 flex-1 rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[12px] text-ink-primary"
            >
              <option value="All">Area: All Toronto</option>
              {GEOGRAPHIC_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>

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

        {/* Bottom Row: Risk Severity Pill Toggles */}
        <div className="flex flex-wrap items-center gap-2 border-t border-subtle pt-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.03em] text-ink-muted uppercase">
            <Funnel size={12} aria-hidden="true" />
            <span>Risk Severity:</span>
          </span>
          {RISK_LEVELS.map((level) => {
            const active = filters.riskLevels.includes(level);
            const cfg = getRiskColorConfig(level);
            return (
              <button
                key={level}
                type="button"
                onClick={() => onToggleRiskLevel(level)}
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
