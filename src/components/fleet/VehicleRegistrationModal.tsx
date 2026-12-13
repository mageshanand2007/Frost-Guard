import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Truck, X } from '@phosphor-icons/react';
import {
  FLEET_DEPOT_OPTIONS,
  VEHICLE_TYPES,
} from '@/data/fleetData';
import type { FleetRegistrationInput, VehicleType } from '@/types/fleet';

interface VehicleRegistrationModalProps {
  open: boolean;
  onClose: () => void;
  onRegister: (input: FleetRegistrationInput) => void;
}

export function VehicleRegistrationModal({
  open,
  onClose,
  onRegister,
}: VehicleRegistrationModalProps) {
  const [callSign, setCallSign] = useState('');
  const [type, setType] = useState<VehicleType>('Snowplow');
  const [bodyModel, setBodyModel] = useState('Volvo VHD 10x4 Front Plow');
  const [year, setYear] = useState('2026');
  const [plate, setPlate] = useState('');
  const [depot, setDepot] = useState(FLEET_DEPOT_OPTIONS[0].name);
  const [operator, setOperator] = useState('');
  const [capacity, setCapacity] = useState('4.0');
  const [status, setStatus] =
    useState<FleetRegistrationInput['status']>('Available');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const depotOption =
    FLEET_DEPOT_OPTIONS.find((option) => option.name === depot) ??
    FLEET_DEPOT_OPTIONS[0];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!callSign.trim() || !plate.trim() || !operator.trim()) return;
    onRegister({
      callSign: callSign.trim(),
      type,
      bodyModel: bodyModel.trim(),
      year: Number.parseInt(year, 10) || new Date().getFullYear(),
      plate: plate.trim(),
      depot: depotOption.name,
      area: depotOption.area,
      operator: operator.trim(),
      saltCapacityT: Number.parseFloat(capacity) || 0,
      status,
    });
    setCallSign('');
    setPlate('');
    setOperator('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fleet-registration-title"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="fg-glass-card relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-lg)] bg-surface-solid p-5 shadow-[var(--shadow-overlay)]"
      >
        <div className="mb-4 flex items-center justify-between border-b border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Truck size={18} className="text-emerald-accent" aria-hidden="true" />
            <div>
              <h2
                id="fleet-registration-title"
                className="text-[16px] font-semibold text-ink-primary"
              >
                Register Fleet Vehicle
              </h2>
              <p className="text-[11px] text-ink-muted">
                Adds a unit to this simulated Toronto shift roster.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vehicle registration"
            className="fg-focus-ring inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-hover hover:text-ink-primary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 text-[13px]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="fleet-callsign-input"
                className="mb-1 block font-medium text-ink-secondary"
              >
                Call Sign / Vehicle ID
              </label>
              <input
                id="fleet-callsign-input"
                required
                value={callSign}
                onChange={(event) => setCallSign(event.target.value)}
                placeholder="Unit PLW-131"
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary placeholder:text-ink-muted"
              />
            </div>

            <div>
              <label
                htmlFor="fleet-type-select"
                className="mb-1 block font-medium text-ink-secondary"
              >
                Vehicle Type
              </label>
              <select
                id="fleet-type-select"
                value={type}
                onChange={(event) => setType(event.target.value as VehicleType)}
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-ink-primary"
              >
                {VEHICLE_TYPES.map((vehicleType) => (
                  <option key={vehicleType} value={vehicleType}>
                    {vehicleType}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="fleet-model-input"
                className="mb-1 block font-medium text-ink-secondary"
              >
                Body / Model
              </label>
              <input
                id="fleet-model-input"
                value={bodyModel}
                onChange={(event) => setBodyModel(event.target.value)}
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary"
              />
            </div>

            <div>
              <label
                htmlFor="fleet-year-input"
                className="mb-1 block font-medium text-ink-secondary"
              >
                Model Year
              </label>
              <input
                id="fleet-year-input"
                type="number"
                min={1990}
                max={2035}
                value={year}
                onChange={(event) => setYear(event.target.value)}
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary"
              />
            </div>

            <div>
              <label
                htmlFor="fleet-plate-input"
                className="mb-1 block font-medium text-ink-secondary"
              >
                Plate / Asset Tag
              </label>
              <input
                id="fleet-plate-input"
                required
                value={plate}
                onChange={(event) => setPlate(event.target.value)}
                placeholder="FG-PLW-131"
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary placeholder:text-ink-muted"
              />
            </div>

            <div>
              <label
                htmlFor="fleet-operator-input"
                className="mb-1 block font-medium text-ink-secondary"
              >
                Assigned Operator
              </label>
              <input
                id="fleet-operator-input"
                required
                value={operator}
                onChange={(event) => setOperator(event.target.value)}
                placeholder="e.g., M. Kowalski"
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary placeholder:text-ink-muted"
              />
            </div>

            <div>
              <label
                htmlFor="fleet-depot-select"
                className="mb-1 block font-medium text-ink-secondary"
              >
                Depot / Yard
              </label>
              <select
                id="fleet-depot-select"
                value={depot}
                onChange={(event) => setDepot(event.target.value)}
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-ink-primary"
              >
                {FLEET_DEPOT_OPTIONS.map((option) => (
                  <option key={option.name} value={option.name}>
                    {option.name} · {option.area}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="fleet-capacity-input"
                className="mb-1 block font-medium text-ink-secondary"
              >
                Salt / Brine Capacity (t)
              </label>
              <input
                id="fleet-capacity-input"
                type="number"
                min={0}
                max={20}
                step={0.1}
                value={capacity}
                onChange={(event) => setCapacity(event.target.value)}
                className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="fleet-status-select"
              className="mb-1 block font-medium text-ink-secondary"
            >
              Initial Status
            </label>
            <select
              id="fleet-status-select"
              value={status}
              onChange={(event) =>
                setStatus(
                  event.target.value as FleetRegistrationInput['status'],
                )
              }
              className="fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-ink-primary"
            >
              <option value="Available">Available</option>
              <option value="Maintenance">Maintenance</option>
            </select>
          </div>

          <div className="rounded-[var(--radius-sm)] border border-sev-advisory-border bg-sev-advisory-bg px-3 py-2 text-[10px] text-ink-secondary">
            Registration is stored in local session state. A production build
            would POST to the fleet asset service and assign a telematics device.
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
            className="fg-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] bg-action px-4 text-[12px] font-semibold text-on-action hover:bg-action-hover"
          >
            <Plus size={13} weight="bold" aria-hidden="true" />
            <span>Register Vehicle</span>
          </button>
        </div>
      </form>
    </div>
  );
}
