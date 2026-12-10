import { List, ShieldCheck, SidebarSimple } from '@phosphor-icons/react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useTorontoClock } from '@/hooks/useTorontoClock';
import type { ThemeMode } from '@/types/shell';

interface TopBarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  navExpanded: boolean;
  onToggleDesktopNav: () => void;
  onOpenMobileNav: () => void;
}

export function TopBar({
  theme,
  onToggleTheme,
  navExpanded,
  onToggleDesktopNav,
  onOpenMobileNav,
}: TopBarProps) {
  const { time, zone, dateLabel } = useTorontoClock();

  return (
    <header className="sticky top-0 z-[var(--z-topbar)] flex h-[var(--topbar-height)] w-full shrink-0 items-center justify-between border-b border-subtle bg-frame px-3 text-ink-primary">
      {/* Left: Nav control + Brand identity */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="fg-focus-ring inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-subtle bg-surface text-ink-secondary transition-colors duration-[var(--duration-fast)] hover:bg-hover hover:text-ink-primary lg:hidden"
        >
          <List size={18} weight="regular" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleDesktopNav}
          aria-label={navExpanded ? 'Collapse navigation rail' : 'Expand navigation rail'}
          aria-expanded={navExpanded}
          className="fg-focus-ring hidden h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-subtle bg-surface text-ink-secondary transition-colors duration-[var(--duration-fast)] hover:bg-hover hover:text-ink-primary lg:inline-flex"
        >
          <SidebarSimple size={18} weight="regular" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-strong bg-surface text-ice">
            <ShieldCheck size={17} weight="regular" aria-hidden="true" />
          </span>
          <div className="flex items-baseline gap-2 truncate">
            <span className="text-[14px] font-semibold tracking-[-0.01em] text-ink-primary">
              FrostGuard AI
            </span>
            <span className="hidden border-l border-subtle pl-2 font-mono text-[11px] font-medium tracking-[0.03em] text-ink-muted uppercase sm:inline">
              Toronto Emergency Ops
            </span>
          </div>
        </div>
      </div>

      {/* Right: Feed status slot + Toronto EST Clock + Theme switcher */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden md:flex">
          <StatusBadge
            variant="stale"
            code="FEED"
            label="Standby · No stream wired"
          />
        </div>

        <div
          className="hidden items-center gap-2 border-l border-subtle pl-3 font-mono text-[12px] text-ink-secondary sm:flex"
          aria-label="Toronto local time"
        >
          <span className="text-[11px] text-ink-muted">{dateLabel}</span>
          <span className="fg-tabular font-medium text-ink-primary">
            {time}
          </span>
          <span className="rounded-[var(--radius-xs)] border border-subtle bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ice">
            {zone}
          </span>
        </div>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
    </header>
  );
}
