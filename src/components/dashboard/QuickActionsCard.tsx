import {
  Lightning,
  TrendUp,
  Truck,
  Warning,
} from '@phosphor-icons/react';

interface QuickActionsCardProps {
  onRaiseAlert: () => void;
  onRunPrediction: () => void;
  onDeployFleet: () => void;
  predictionRunning: boolean;
}

export function QuickActionsCard({
  onRaiseAlert,
  onRunPrediction,
  onDeployFleet,
  predictionRunning,
}: QuickActionsCardProps) {
  return (
    <section
      aria-labelledby="quick-actions-heading"
      className="fg-glass-card flex flex-col justify-between rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      <div className="mb-3.5 flex items-center gap-2">
        <Lightning
          size={18}
          weight="fill"
          aria-hidden="true"
          className="text-emerald-accent"
        />
        <h2
          id="quick-actions-heading"
          className="text-[16px] font-semibold tracking-[-0.01em] text-ink-primary"
        >
          Quick Actions
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {/* Raise Alert */}
        <button
          type="button"
          onClick={onRaiseAlert}
          className="fg-focus-ring flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-sev-critical-border bg-sev-critical-bg px-3 py-3 text-center transition-colors duration-[var(--duration-fast)] hover:brightness-110"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sev-critical-border text-sev-critical">
            <Warning size={18} weight="duotone" aria-hidden="true" />
          </span>
          <span className="text-[12px] font-semibold text-ink-primary">
            Raise Alert
          </span>
        </button>

        {/* Run Prediction */}
        <button
          type="button"
          onClick={onRunPrediction}
          className="fg-focus-ring flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-sev-advisory-border bg-sev-advisory-bg px-3 py-3 text-center transition-colors duration-[var(--duration-fast)] hover:brightness-110"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sev-advisory-border text-ice">
            <TrendUp size={18} weight="duotone" aria-hidden="true" />
          </span>
          <span className="text-[12px] font-semibold text-ink-primary">
            {predictionRunning ? 'Updating...' : 'Run Prediction'}
          </span>
        </button>

        {/* Deploy Fleet (adapted from Deploy Resources) */}
        <button
          type="button"
          onClick={onDeployFleet}
          className="fg-focus-ring flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-emerald-border bg-emerald-tint px-3 py-3 text-center transition-colors duration-[var(--duration-fast)] hover:brightness-110"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-border text-emerald-accent">
            <Truck size={18} weight="duotone" aria-hidden="true" />
          </span>
          <span className="text-[12px] font-semibold text-ink-primary">
            Deploy Fleet
          </span>
        </button>
      </div>
    </section>
  );
}
