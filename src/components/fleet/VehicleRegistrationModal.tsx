import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { PencilSimple, Plus, Truck, X } from '@phosphor-icons/react';
import {
  FLEET_DEPOT_OPTIONS,
  VEHICLE_TYPES,
} from '@/data/fleetData';
import type {
  FleetRegistrationInput,
  FleetVehicle,
  FleetVehicleEditInput,
  VehicleType,
} from '@/types/fleet';

interface VehicleRegistrationModalProps {
  open: boolean;
  onClose: () => void;
  onRegister: (input: FleetRegistrationInput) => void;
  /** When set, the form edits this unit instead of registering a new one. */
  editing?: FleetVehicle | null;
  onUpdate?: (vehicleId: string, input: FleetVehicleEditInput) => void;
}

const INPUT_CLASS =
  'fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-3 text-ink-primary placeholder:text-ink-muted';
const SELECT_CLASS =
  'fg-focus-ring h-10 w-full rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-ink-primary';
const LABEL_CLASS = 'mb-1 block font-medium text-ink-secondary';

/**
 * Register or edit a fleet unit. Edit mode is keyed by the parent, so the
 * form state always starts from the unit being edited.
 */
export function VehicleRegistrationModal({
  open,
  onClose,
  onRegister,
  editing = null,
  onUpdate,
}: VehicleRegistrationModalProps) {
  const isEdit = Boolean(editing);
  const [callSign, setCallSign] = useState(editing?.callSign ?? '');
  const [type, setType] = useState<VehicleType>(editing?.type ?? 'Snowplow');
  const [bodyModel, setBodyModel] = useState(
    editing?.bodyModel ?? 'Volvo VHD 10x4 Front Plow',
  );
  const [year, setYear] = useState(String(editing?.year ?? 2026));
  const [plate, setPlate] = useState(editing?.plate ?? '');
  const [depot, setDepot] = useState(editing?.depot ?? FLEET_DEPOT_OPTIONS[0].name);
  const [operator, setOperator] = useState(editing?.operator ?? '');
  const [capacity, setCapacity] = useState(String(editing?.saltCapacityT ?? 4));
  const [saltLoad, setSaltLoad] = useState(String(editing?.saltLoadPct ?? 100));
  const [fuel, setFuel] = useState(String(editing?.fuelPct ?? 95));
  const [odometer, setOdometer] = useState(String(editing?.odometerKm ?? 0));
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
    const shared = {
      callSign: callSign.trim(),
      type,
      bodyModel: bodyModel.trim(),
      year: Number.parseInt(year, 10) || new Date().getFullYear(),
      plate: plate.trim(),
      depot: depotOption.name,
      operator: operator.trim(),
      saltCapacityT: Number.parseFloat(capacity) || 0,
    };
    if (isEdit && editing && onUpdate) {
      onUpdate(editing.id, {
        ...shared,
        saltLoadPct: Number.parseFloat(saltLoad) || 0,
        fuelPct: Number.parseFloat(fuel) || 0,
        odometerKm: Number.parseFloat(odometer) || 0,
      });
    } else {
      onRegister({ ...shared, area: depotOption.area, status });
    }
    onClose();
  };

  const title = isEdit ? 'Edit Fleet Unit' : 'Register Fleet Vehicle';
  const description = isEdit
    ? `Update ${editing?.id}. Changes are saved to the shared roster.`
    : 'Adds a unit to the shared Toronto fleet roster.';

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
                {title}
              </h2>
              <p className="text-[11px] text-ink-muted">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vehicle form"
            className="fg-focus-ring inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-hover hover:text-ink-primary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 text-[13px]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="fleet-callsign-input" className={LABEL_CLASS}>
                Call Sign / Vehicle ID
              </label>
              <input
                id="fleet-callsign-input"
                required
                value={callSign}
                onChange={(event) => setCallSign(event.target.value)}
                placeholder="Unit PLW-131"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="fleet-type-select" className={LABEL_CLASS}>
                Vehicle Type
              </label>
              <select
                id="fleet-type-select"
                value={type}
                onChange={(event) => setType(event.target.value as VehicleType)}
                className={SELECT_CLASS}
              >
                {VEHICLE_TYPES.map((vehicleType) => (
                  <option key={vehicleType} value={vehicleType}>
                    {vehicleType}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fleet-model-input" className={LABEL_CLASS}>
                Body / Model
              </label>
              <input
                id="fleet-model-input"
                value={bodyModel}
                onChange={(event) => setBodyModel(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="fleet-year-input" className={LABEL_CLASS}>
                Model Year
              </label>
              <input
                id="fleet-year-input"
                type="number"
                min={1990}
                max={2035}
                value={year}
                onChange={(event) => setYear(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="fleet-plate-input" className={LABEL_CLASS}>
                Plate / Asset Tag
              </label>
              <input
                id="fleet-plate-input"
                required
                value={plate}
                onChange={(event) => setPlate(event.target.value)}
                placeholder="FG-PLW-131"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="fleet-operator-input" className={LABEL_CLASS}>
                Assigned Operator
              </label>
              <input
                id="fleet-operator-input"
                required
                value={operator}
                onChange={(event) => setOperator(event.target.value)}
                placeholder="e.g., M. Kowalski"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="fleet-depot-select" className={LABEL_CLASS}>
                Depot / Yard
              </label>
              <select
                id="fleet-depot-select"
                value={depot}
                onChange={(event) => setDepot(event.target.value)}
                className={SELECT_CLASS}
              >
                {FLEET_DEPOT_OPTIONS.map((option) => (
                  <option key={option.name} value={option.name}>
                    {option.name} · {option.area}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fleet-capacity-input" className={LABEL_CLASS}>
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
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {isEdit ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="fleet-salt-input" className={LABEL_CLASS}>
                  Salt Load (%)
                </label>
                <input
                  id="fleet-salt-input"
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={saltLoad}
                  onChange={(event) => setSaltLoad(event.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="fleet-fuel-input" className={LABEL_CLASS}>
                  Fuel (%)
                </label>
                <input
                  id="fleet-fuel-input"
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={fuel}
                  onChange={(event) => setFuel(event.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="fleet-odometer-input" className={LABEL_CLASS}>
                  Odometer (km)
                </label>
                <input
                  id="fleet-odometer-input"
                  type="number"
                  min={0}
                  step={0.1}
                  value={odometer}
                  onChange={(event) => setOdometer(event.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="fleet-status-select" className={LABEL_CLASS}>
                Initial Status
              </label>
              <select
                id="fleet-status-select"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as FleetRegistrationInput['status'])
                }
                className={SELECT_CLASS}
              >
                <option value="Available">Available</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
          )}

          <div className="rounded-[var(--radius-sm)] border border-sev-advisory-border bg-sev-advisory-bg px-3 py-2 text-[10px] text-ink-secondary">
            Saved to the shared fleet roster in Supabase. Other open dashboards
            update in realtime. Position and status changes come from the
            simulated feed, not live GPS.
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
            {isEdit ? (
              <PencilSimple size={13} aria-hidden="true" />
            ) : (
              <Plus size={13} weight="bold" aria-hidden="true" />
            )}
            <span>{isEdit ? 'Save Changes' : 'Register Vehicle'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
