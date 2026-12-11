import type { KpiSlot } from '@/types/shell';

interface KpiStatusStripProps {
  slots: KpiSlot[];
}

export function KpiStatusStrip({ slots }: KpiStatusStripProps) {
  return (
    <section
      aria-label="Operational telemetry status strip"
      className="border-b border-subtle bg-subtle"
    >
      <div className="grid grid-cols-2 gap-px sm:grid-cols-3 lg:grid-cols-5">
        {slots.map((slot) => (
          <div
            key={slot.id}
            className="flex min-h-[var(--kpi-strip-height)] flex-col justify-between bg-surface px-3 py-2 last:col-span-2 sm:last:col-span-2 lg:last:col-span-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-sans text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                {slot.label}
              </span>
              <span className="shrink-0 font-mono text-[10px] font-medium text-ink-muted">
                {slot.unitHint}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2 pt-1">
              <span
                className="fg-tabular text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink-secondary"
                aria-label={`${slot.label}: awaiting telemetry feed`}
              >
                —
              </span>
              <span className="truncate font-mono text-[11px] text-ink-muted">
                {slot.sourceName} · standby
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
