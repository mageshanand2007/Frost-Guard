import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Path, Plus, X } from '@phosphor-icons/react';
import type { WinterCorridor } from '@/types/corridor';
import type { FleetRouteInput } from '@/types/fleet';
import type { RiskLevel } from '@/types/shell';

interface RouteFormModalProps {
  open: boolean;
  onClose: () => void;
  corridors: WinterCorridor[];
  onCreate: (input: FleetRouteInput) => void;
}

const RISK_LEVELS: RiskLevel[] = ['Low', 'Moderate', 'High', 'Critical'];

const INPUT_CLASS =
  'fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary placeholder:text-ink-muted';
const LABEL_CLASS = 'mb-1 block font-medium text-ink-secondary';

/** Creates a dispatchable route on a Toronto corridor. Waypoints come from the corridor geometry. */
export function RouteFormModal({ open, onClose, corridors, onCreate }: RouteFormModalProps) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [chosenCorridorId, setCorridorId] = useState('');
  // Corridors can arrive after mount, so fall back to the first one until the user picks.
  const corridorId = chosenCorridorId || corridors[0]?.id || '';
  const [priority, setPriority] = useState<RiskLevel>('Moderate');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedCorridor = corridors.find((corridor) => corridor.id === corridorId);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!code.trim() || !name.trim() || !corridorId) return;
    onCreate({ code, name, corridorId, priority, notes });
    setCode('');
    setName('');
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fleet-route-form-title"
    >
      <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="fg-glass-card relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-lg)] bg-surface-solid p-5 shadow-[var(--shadow-overlay)]"
      >
        <div className="mb-4 flex items-center justify-between border-b border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Path size={18} className="text-emerald-accent" aria-hidden="true" />
            <div>
              <h2 id="fleet-route-form-title" className="text-[16px] font-semibold text-ink-primary">
                New Route
              </h2>
              <p className="text-[11px] text-ink-muted">
                Creates an unassigned route on a corridor. Assign a unit from the board.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close route form"
            className="fg-focus-ring inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-hover hover:text-ink-primary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 text-[13px]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="route-code-input" className={LABEL_CLASS}>
                Route Code
              </label>
              <input
                id="route-code-input"
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="GAR-E-11"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="route-name-input" className={LABEL_CLASS}>
                Route Name
              </label>
              <input
                id="route-name-input"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Gardiner Eastbound Salting"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="route-corridor-select" className={LABEL_CLASS}>
                Corridor
              </label>
              <select
                id="route-corridor-select"
                value={corridorId}
                onChange={(event) => setCorridorId(event.target.value)}
                className={INPUT_CLASS}
              >
                {corridors.map((corridor) => (
                  <option key={corridor.id} value={corridor.id}>
                    {corridor.shortName} · {corridor.area}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="route-priority-select" className={LABEL_CLASS}>
                Priority
              </label>
              <select
                id="route-priority-select"
                value={priority}
                onChange={(event) => setPriority(event.target.value as RiskLevel)}
                className={INPUT_CLASS}
              >
                {RISK_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="route-notes-input" className={LABEL_CLASS}>
              Notes
            </label>
            <textarea
              id="route-notes-input"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="fg-focus-ring w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 py-2 text-ink-primary placeholder:text-ink-muted"
            />
          </div>
          <p className="text-[11px] text-ink-muted">
            {selectedCorridor
              ? `Route length is measured from the ${selectedCorridor.shortName} geometry.`
              : 'No corridors are available to route on.'}
          </p>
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
            disabled={!selectedCorridor}
            className="fg-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] bg-action px-4 text-[12px] font-semibold text-on-action hover:bg-action-hover disabled:opacity-50"
          >
            <Plus size={13} weight="bold" aria-hidden="true" />
            <span>Create Route</span>
          </button>
        </div>
      </form>
    </div>
  );
}
