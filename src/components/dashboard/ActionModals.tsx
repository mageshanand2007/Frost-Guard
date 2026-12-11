import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Truck, Warning, X } from '@phosphor-icons/react';
import type { FleetUnit, RiskLevel, WinterIncident } from '@/types/shell';

interface RaiseAlertModalProps {
  open: boolean;
  onClose: () => void;
  onCreateIncident: (incident: Omit<WinterIncident, 'id' | 'reportedAgo' | 'timestampEst'>) => void;
}

export function RaiseAlertModal({
  open,
  onClose,
  onCreateIncident,
}: RaiseAlertModalProps) {
  const [title, setTitle] = useState('');
  const [corridor, setCorridor] = useState('Lake Shore Blvd W & Bathurst');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('High');
  const [category, setCategory] =
    useState<WinterIncident['category']>('Collision / Black Ice');
  const [summary, setSummary] = useState(
    'Rapid pavement refreeze reported by mobile patrol unit.',
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateIncident({
      title: title.trim(),
      corridor: corridor.trim(),
      ward: 'Ward 10 · Spadina-Fort York',
      category,
      riskLevel,
      roadTempC: -8.2,
      assignedUnitId: null,
      status: 'Active',
      summary: summary.trim(),
      mapX: 356,
      mapY: 296,
    });
    setTitle('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="raise-alert-title"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="fg-glass-card relative z-10 w-full max-w-md rounded-[var(--radius-lg)] bg-surface-solid p-5 shadow-[var(--shadow-overlay)]"
      >
        <div className="mb-4 flex items-center justify-between border-b border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Warning size={18} className="text-sev-critical" aria-hidden="true" />
            <h2
              id="raise-alert-title"
              className="text-[16px] font-semibold text-ink-primary"
            >
              Raise Toronto Winter Alert
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close raise alert modal"
            className="fg-focus-ring inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-hover hover:text-ink-primary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 text-[13px]">
          <div>
            <label htmlFor="alert-title-input" className="mb-1 block font-medium text-ink-secondary">
              Incident Headline
            </label>
            <input
              id="alert-title-input"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Lake Shore Blvd – Black Ice"
              className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary placeholder:text-ink-muted"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="alert-risk-select" className="mb-1 block font-medium text-ink-secondary">
                Severity
              </label>
              <select
                id="alert-risk-select"
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-ink-primary"
              >
                <option value="Moderate">Moderate</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label htmlFor="alert-category-select" className="mb-1 block font-medium text-ink-secondary">
                Category
              </label>
              <select
                id="alert-category-select"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as WinterIncident['category'])
                }
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-ink-primary"
              >
                <option value="Collision / Black Ice">Collision / Black Ice</option>
                <option value="Plow Delay">Plow Delay</option>
                <option value="Visibility / Squall">Visibility / Squall</option>
                <option value="Hydro Icing">Hydro Icing</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="alert-corridor-input" className="mb-1 block font-medium text-ink-secondary">
              Corridor / Intersection
            </label>
            <input
              id="alert-corridor-input"
              value={corridor}
              onChange={(e) => setCorridor(e.target.value)}
              className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary"
            />
          </div>

          <div>
            <label htmlFor="alert-summary-input" className="mb-1 block font-medium text-ink-secondary">
              Field Notes
            </label>
            <textarea
              id="alert-summary-input"
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="fg-focus-ring w-full rounded-[var(--radius-sm)] border border-strong bg-elevated p-2.5 text-ink-primary"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="fg-focus-ring h-9 rounded-[var(--radius-sm)] border border-strong bg-elevated px-3.5 text-[12px] font-medium text-ink-primary hover:bg-hover"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="fg-focus-ring h-9 rounded-[var(--radius-sm)] bg-sev-critical-solid px-4 text-[12px] font-semibold text-white hover:opacity-90"
          >
            Log Alert
          </button>
        </div>
      </form>
    </div>
  );
}

interface DeployFleetModalProps {
  open: boolean;
  fleet: FleetUnit[];
  incidents: WinterIncident[];
  onClose: () => void;
  onDeploy: (unitId: string, incidentId: string) => void;
}

export function DeployFleetModal({
  open,
  fleet,
  incidents,
  onClose,
  onDeploy,
}: DeployFleetModalProps) {
  const availableUnits = fleet.filter((u) => u.status === 'Available');
  const [unitId, setUnitId] = useState(availableUnits[0]?.id ?? fleet[0]?.id ?? '');
  const [incidentId, setIncidentId] = useState(incidents[0]?.id ?? '');

  useEffect(() => {
    if (!open) return;
    setUnitId(availableUnits[0]?.id ?? fleet[0]?.id ?? '');
    setIncidentId(incidents[0]?.id ?? '');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, fleet, incidents, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!unitId || !incidentId) return;
    onDeploy(unitId, incidentId);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deploy-fleet-title"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="fg-glass-card relative z-10 w-full max-w-md rounded-[var(--radius-lg)] bg-surface-solid p-5 shadow-[var(--shadow-overlay)]"
      >
        <div className="mb-4 flex items-center justify-between border-b border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Truck size={18} className="text-emerald-accent" aria-hidden="true" />
            <h2
              id="deploy-fleet-title"
              className="text-[16px] font-semibold text-ink-primary"
            >
              Deploy Winter Fleet Unit
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deploy fleet modal"
            className="fg-focus-ring inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-hover hover:text-ink-primary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 text-[13px]">
          <div>
            <label htmlFor="deploy-unit-select" className="mb-1 block font-medium text-ink-secondary">
              Snowplow / Salt / Hydro Unit
            </label>
            <select
              id="deploy-unit-select"
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary"
            >
              {fleet.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.callSign} · {u.type} ({u.status}, {u.saltPct}% load)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="deploy-incident-select" className="mb-1 block font-medium text-ink-secondary">
              Target Incident / Corridor
            </label>
            <select
              id="deploy-incident-select"
              value={incidentId}
              onChange={(e) => setIncidentId(e.target.value)}
              className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.id} — {inc.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="fg-focus-ring h-9 rounded-[var(--radius-sm)] border border-strong bg-elevated px-3.5 text-[12px] font-medium text-ink-primary hover:bg-hover"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="fg-focus-ring h-9 rounded-[var(--radius-sm)] bg-action px-4 text-[12px] font-semibold text-on-action hover:bg-action-hover"
          >
            Confirm Dispatch
          </button>
        </div>
      </form>
    </div>
  );
}
