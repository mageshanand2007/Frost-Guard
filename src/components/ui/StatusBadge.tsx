import type { ComponentType } from 'react';
import {
  CheckCircle,
  Info,
  MinusCircle,
  Warning,
  WarningOctagon,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import type { SeverityVariant } from '@/types/shell';

interface StatusBadgeProps {
  variant: SeverityVariant;
  code: string;
  label: string;
  solid?: boolean;
}

const VARIANT_CONFIG: Record<
  SeverityVariant,
  {
    Icon: ComponentType<IconProps>;
    styleClass: string;
    solidClass: string;
  }
> = {
  critical: {
    Icon: WarningOctagon,
    styleClass:
      'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
    solidClass:
      'bg-sev-critical-solid border-sev-critical-solid text-white',
  },
  high: {
    Icon: Warning,
    styleClass: 'bg-sev-high-bg border-sev-high-border text-sev-high',
    solidClass: 'bg-sev-high-solid border-sev-high-solid text-white',
  },
  advisory: {
    Icon: Info,
    styleClass:
      'bg-sev-advisory-bg border-sev-advisory-border text-sev-advisory',
    solidClass: 'bg-action border-action text-on-action',
  },
  nominal: {
    Icon: CheckCircle,
    styleClass:
      'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
    solidClass:
      'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
  },
  stale: {
    Icon: MinusCircle,
    styleClass:
      'bg-status-stale-bg border-status-stale-border text-status-stale',
    solidClass:
      'bg-status-stale-bg border-status-stale-border text-status-stale',
  },
};

export function StatusBadge({
  variant,
  code,
  label,
  solid = false,
}: StatusBadgeProps) {
  const { Icon, styleClass, solidClass } = VARIANT_CONFIG[variant];

  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 font-mono text-[11px] leading-4 font-medium tracking-[0.02em] whitespace-nowrap ${
        solid ? solidClass : styleClass
      }`}
    >
      <Icon size={14} weight="regular" aria-hidden="true" className="shrink-0" />
      <span>{code}</span>
      <span className="font-sans text-[11px] font-medium tracking-normal opacity-90">
        {label}
      </span>
    </span>
  );
}
