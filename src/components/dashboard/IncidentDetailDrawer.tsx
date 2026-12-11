import { useEffect, useRef } from 'react';
import { CheckCircle, MapPin, ThermometerCold, Truck, X } from '@phosphor-icons/react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { FleetUnit, SeverityVariant, WinterIncident } from '@/types/shell';

interface IncidentDetailDrawerProps {
  incident: WinterIncident | null;
  fleet: FleetUnit[];
  onClose: () => void;
  onUpdateStatus: (id: string, status: WinterIncident['status']) => void;
  onAssignUnit: (incidentId: string, unitId: string) => void;
}

const RISK_TO_SEVERITY: Record<WinterIncident['riskLevel'], SeverityVariant> = {
  Low: 'nominal',
  Moderate: 'high',
  High: 'critical',
  Critical: 'critical',
};

export function IncidentDetailDrawer({
  incident,
  fleet,
  onClose,
  onUpdateStatus,
  onAssignUnit,
}: IncidentDetailDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!incident) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [incident, onClose]);

  if (!incident) return null;

  return (
    <div
      className="fixed inset-0 z-[var(--z-drawer)] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-incident-title"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-[var(--drawer-width)] flex-col border-l border-strong bg-surface-solid shadow-[var(--shadow-overlay)]">
        <div className="flex items-start justify-between gap-3 border-b border-subtle bg-elevated px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-emerald-accent">
                {incident.id}
              </span>
              <StatusBadge
                variant={RISK_TO_SEVERITY[incident.riskLevel]}
                code={incident.riskLevel.toUpperCase()}
                label={incident.status}
              />
            </div>
            <h2
              id="drawer-incident-title"
              className="mt-1.5 text-[16px] leading-5 font-semibold text-ink-primary"
            >
              {incident.title}
            </h2>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close incident detail drawer"
            className="fg-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-subtle bg-surface text-ink-secondary hover:bg-hover hover:text-ink-primary sm:h-9 sm:w-9"
          >
            <X size={16} weight="regular" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5 text-[13px]">
          {/* Location & Telemetry */}
          <div className="rounded-[var(--radius-md)] border border-subtle bg-elevated p-3.5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-ink-primary">
              <MapPin size={15} className="text-emerald-accent" aria-hidden="true" />
              <span>{incident.corridor}</span>
            </div>
            <div className="mt-1 text-[12px] text-ink-muted">
              {incident.ward} · Reported {incident.timestampEst} ({incident.reportedAgo})
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-subtle pt-3">
              <div className="flex items-center gap-2">
                <ThermometerCold size={15} className="text-ice" aria-hidden="true" />
                <div>
                  <div className="text-[11px] text-ink-muted">Road Surface</div>
                  <div className="fg-tabular font-mono text-[13px] font-semibold text-ink-primary">
                    {incident.roadTempC} °C
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Truck size={15} className="text-emerald-accent" aria-hidden="true" />
                <div>
                  <div className="text-[11px] text-ink-muted">Assigned Unit</div>
                  <div className="font-mono text-[13px] font-semibold text-ink-primary">
                    {incident.assignedUnitId ?? 'Unassigned'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Operational Notes */}
          <div>
            <h3 className="mb-1.5 font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              Dispatch Assessment
            </h3>
            <p className="leading-5 text-ink-secondary">{incident.summary}</p>
          </div>

          {/* Assign Fleet Unit */}
          <div>
            <label
              htmlFor="drawer-unit-select"
              className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase"
            >
              Assign / Reassign Unit
            </label>
            <select
              id="drawer-unit-select"
              value={incident.assignedUnitId ?? ''}
              onChange={(e) => onAssignUnit(incident.id, e.target.value)}
              className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-surface-solid px-3 text-[13px] text-ink-primary"
            >
              <option value="">Select Toronto fleet unit...</option>
              {fleet.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.callSign} ({unit.type} · {unit.status})
                </option>
              ))}
            </select>
          </div>

          {/* Status Transition Actions */}
          <div className="mt-auto border-t border-subtle pt-4">
            <div className="mb-2 font-mono text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              Response State
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['Active', 'Dispatched', 'Contained'] as const).map((status) => {
                const active = incident.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => onUpdateStatus(incident.id, status)}
                    aria-pressed={active}
                    className={`fg-focus-ring inline-flex h-10 items-center justify-center gap-1 rounded-[var(--radius-sm)] border text-[12px] font-semibold transition-colors ${
                      active
                        ? 'border-emerald-border bg-emerald-tint text-emerald-accent'
                        : 'border-subtle bg-elevated text-ink-secondary hover:bg-hover hover:text-ink-primary'
                    }`}
                  >
                    {active && (
                      <CheckCircle size={13} weight="bold" aria-hidden="true" />
                    )}
                    <span>{status}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
