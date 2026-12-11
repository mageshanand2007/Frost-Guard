import { Moon, Sun } from '@phosphor-icons/react';
import type { ThemeMode } from '@/types/shell';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === 'command-dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={
        isDark
          ? 'Switch to Daylight Field theme'
          : 'Switch to Command Dark theme'
      }
      title={
        isDark
          ? 'Command Dark active — switch to Daylight Field'
          : 'Daylight Field active — switch to Command Dark'
      }
      className="fg-focus-ring inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full border border-subtle bg-elevated px-3 text-[12px] font-medium text-ink-primary transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-hover sm:h-9 sm:min-w-0"
    >
      {isDark ? (
        <Moon size={15} weight="regular" aria-hidden="true" className="text-emerald-accent" />
      ) : (
        <Sun size={15} weight="regular" aria-hidden="true" className="text-emerald-accent" />
      )}
      <span className="hidden xl:inline">
        {isDark ? 'Dark' : 'Daylight'}
      </span>
    </button>
  );
}
