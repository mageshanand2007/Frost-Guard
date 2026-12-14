import { useEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Check, Desktop, Moon, Sun } from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import { resolveTheme } from '@/hooks/useTheme';
import type { ThemePreference } from '@/hooks/useTheme';

interface ThemeToggleProps {
  preference: ThemePreference;
  onChange: (preference: ThemePreference) => void;
}

const OPTIONS: Array<{ value: ThemePreference; label: string; Icon: ComponentType<IconProps> }> = [
  { value: 'light', label: 'Light (Daylight)', Icon: Sun },
  { value: 'dark', label: 'Dark (Night)', Icon: Moon },
  { value: 'system', label: 'System Default', Icon: Desktop },
];

/**
 * Sun/moon pill that opens a Light / Dark / System menu (persisted by useTheme).
 * The highlighted icon shows the theme currently applied.
 */
export function ThemeToggle({ preference, onChange }: ThemeToggleProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const osDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = resolveTheme(preference, osDark) === 'command-dark';

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const iconClass = (active: boolean) =>
    `inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-[var(--duration-fast)] ${
      active ? 'bg-action text-on-action shadow-sm' : 'text-ink-secondary'
    }`;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${OPTIONS.find((o) => o.value === preference)?.label ?? preference}`}
        className="fg-focus-ring fg-chip inline-flex h-10 items-center gap-0.5 rounded-full p-1"
      >
        <span className={iconClass(!isDark)}>
          <Sun size={16} weight={!isDark ? 'fill' : 'regular'} aria-hidden="true" />
        </span>
        <span className={iconClass(isDark)}>
          <Moon size={16} weight={isDark ? 'fill' : 'regular'} aria-hidden="true" />
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Theme"
          className="fg-glass-card absolute top-full right-0 z-[var(--z-overlay)] mt-2 w-52 rounded-[var(--radius-md)] p-1.5 shadow-[var(--shadow-overlay)]"
        >
          {OPTIONS.map(({ value, label, Icon }) => {
            const checked = preference === value;
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                onClick={() => {
                  onChange(value);
                  setOpen(false);
                }}
                className="fg-focus-ring flex w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-hover"
              >
                <Icon size={17} aria-hidden="true" className="text-ink-secondary" />
                <span className="flex-1">{label}</span>
                {checked && <Check size={16} weight="bold" aria-hidden="true" className="text-emerald-accent" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
