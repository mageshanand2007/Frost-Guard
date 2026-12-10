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
      className="fg-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-strong bg-elevated px-2.5 text-[12px] font-medium text-ink-primary transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-hover"
    >
      {isDark ? (
        <Moon size={16} weight="regular" aria-hidden="true" className="text-ice" />
      ) : (
        <Sun size={16} weight="regular" aria-hidden="true" className="text-ice" />
      )}
      <span className="hidden sm:inline">
        {isDark ? 'Command Dark' : 'Daylight Field'}
      </span>
    </button>
  );
}
