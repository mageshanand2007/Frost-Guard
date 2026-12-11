import { useState } from 'react';
import type { ComponentType } from 'react';
import {
  BellSimple,
  Broadcast,
  Check,
  Cpu,
  Heartbeat,
  Planet,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import type { SubsystemStatus } from '@/types/shell';

interface SystemStatusCardProps {
  subsystems: SubsystemStatus[];
}

const SUBSYSTEM_ICONS: Record<string, ComponentType<IconProps>> = {
  'ai-inference': Cpu,
  'eccc-radar': Planet,
  'rwis-sensors': Broadcast,
  'dispatch-alerts': BellSimple,
};

export function SystemStatusCard({ subsystems }: SystemStatusCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = subsystems.find((s) => s.id === selectedId) ?? null;

  return (
    <section
      aria-labelledby="system-status-heading"
      className="fg-glass-card flex flex-col justify-between rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-border bg-emerald-tint text-emerald-accent">
          <Heartbeat size={18} weight="duotone" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="system-status-heading"
            className="text-[16px] leading-5 font-semibold tracking-[-0.01em] text-ink-primary"
          >
            System Status
          </h2>
          <p className="mt-0.5 flex items-center gap-1 text-[12px] text-emerald-accent">
            <Check size={12} weight="bold" aria-hidden="true" />
            <span>All systems operational</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {subsystems.map((item) => {
          const Icon = SUBSYSTEM_ICONS[item.id] ?? Cpu;
          const isSelected = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                setSelectedId((prev) => (prev === item.id ? null : item.id))
              }
              aria-pressed={isSelected}
              className={`fg-focus-ring flex flex-col items-center justify-center rounded-[var(--radius-md)] border px-2 py-3 text-center transition-colors duration-[var(--duration-fast)] ${
                isSelected
                  ? 'border-emerald-border bg-emerald-tint'
                  : 'border-subtle bg-elevated hover:bg-hover'
              }`}
            >
              <span className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-border/60 bg-emerald-tint text-emerald-accent">
                <Icon size={16} weight="regular" aria-hidden="true" />
              </span>
              <span className="text-[12px] font-medium text-ink-primary">
                {item.name}
              </span>
              <span className="mt-0.5 text-[11px] font-semibold text-emerald-accent">
                {item.status}
              </span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mt-2.5 flex items-center justify-between rounded-[var(--radius-sm)] border border-subtle bg-elevated px-3 py-1.5 text-[11px]">
          <span className="truncate text-ink-secondary">{selected.detail}</span>
          <span className="ml-2 shrink-0 font-mono text-emerald-accent">
            {selected.latencyLabel}
          </span>
        </div>
      )}
    </section>
  );
}
