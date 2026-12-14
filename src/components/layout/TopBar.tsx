import { useEffect, useRef, useState } from 'react';
import type { ComponentType, RefObject } from 'react';
import {
  ArrowRight,
  Bell,
  Broadcast,
  CalendarBlank,
  FileText,
  Snowflake,
  House,
  List,
  MapTrifold,
  Stack,
  TrendUp,
  Warning,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { useTorontoClock } from '@/hooks/useTorontoClock';
import type { ThemePreference } from '@/hooks/useTheme';
import type {
  NavRoute,
  WinterIncident,
  WorkspaceViewId,
} from '@/types/shell';

interface TopBarProps {
  routes: NavRoute[];
  activeView: WorkspaceViewId;
  onSelectView: (view: WorkspaceViewId) => void;
  themePreference: ThemePreference;
  onChangeTheme: (preference: ThemePreference) => void;
  onOpenMobileNav: () => void;
  mobileNavTriggerRef?: RefObject<HTMLButtonElement | null>;
  incidents: WinterIncident[];
  unreadCount: number;
  onClearUnread: () => void;
  onSelectIncident: (incident: WinterIncident) => void;
  onRaiseAlert: () => void;
}

const NAV_ICONS: Record<WorkspaceViewId, ComponentType<IconProps>> = {
  dashboard: House,
  'live-map': MapTrifold,
  monitoring: Broadcast,
  prediction: TrendUp,
  incidents: Warning,
  resources: Stack,
  reports: FileText,
};

/** Shorter labels shown in the top bar only (route config is unchanged). */
const NAV_SHORT_LABELS: Partial<Record<WorkspaceViewId, string>> = {
  'live-map': 'Map',
};

/** "19:58:04" -> "07:58 PM" for the date pill. */
function to12Hour(time: string): string {
  const [h = '0', m = '00'] = time.split(':');
  const hour = Number(h);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(h12).padStart(2, '0')}:${m} ${suffix}`;
}

export function TopBar({
  routes,
  activeView,
  onSelectView,
  themePreference,
  onChangeTheme,
  onOpenMobileNav,
  mobileNavTriggerRef,
  incidents,
  unreadCount,
  onClearUnread,
  onSelectIncident,
  onRaiseAlert,
}: TopBarProps) {
  const { time, zone, dateLabel } = useTorontoClock();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotifOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  return (
    <header className="sticky top-0 z-[var(--z-topbar)] w-full border-b border-subtle bg-frame backdrop-blur-xl">
      <div className="mx-auto flex h-[var(--topbar-height)] max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6">
        {/* Left: Mobile Trigger + FrostGuard Pine/Shield Brand */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            ref={mobileNavTriggerRef}
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="fg-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-subtle bg-surface text-ink-secondary transition-colors duration-[var(--duration-fast)] hover:bg-hover hover:text-ink-primary lg:hidden"
          >
            <List size={18} weight="regular" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onSelectView('dashboard')}
            className="fg-focus-ring flex shrink-0 items-center gap-2.5 rounded-[var(--radius-sm)] py-1 text-left"
          >
            <Snowflake size={38} weight="bold" aria-hidden="true" className="shrink-0 text-emerald-accent" />
            <div className="min-w-0">
              <div className="fg-heading truncate text-[16px] leading-5 font-extrabold tracking-[-0.02em]">
                FrostGuard AI
              </div>
              <div className="hidden truncate text-[11px] leading-3.5 text-ink-muted sm:block">
                Winter Risk Intelligence
              </div>
            </div>
          </button>
        </div>

        {/* Center: Pill Navigation */}
        <nav
          aria-label="Primary dashboard navigation"
          className="hidden items-center gap-0.5 lg:flex xl:gap-1"
        >
          {routes.map((route) => {
            const Icon = NAV_ICONS[route.id];
            const isActive = route.id === activeView;

            return (
              <button
                key={route.id}
                type="button"
                onClick={() => onSelectView(route.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`fg-focus-ring inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] xl:px-4 xl:text-[14px] ${
                  isActive
                    ? 'bg-action text-on-action shadow-[0_6px_16px_rgb(22_139_235_/_0.32)]'
                    : 'text-ink-primary hover:bg-hover'
                }`}
              >
                <Icon
                  size={17}
                  weight={isActive ? 'fill' : 'regular'}
                  aria-hidden="true"
                  className={`hidden xl:inline-block ${isActive ? '' : 'text-ink-secondary'}`}
                />
                <span>{NAV_SHORT_LABELS[route.id] ?? route.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Location Pill + Clock + Theme + Notifications + Avatar */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            className="fg-chip hidden h-10 items-center gap-2 rounded-full px-3.5 text-[12px] text-ink-primary md:inline-flex"
            aria-label={`Toronto local time, ${dateLabel}, ${to12Hour(time)} ${zone}`}
            title={`Toronto (${zone})`}
          >
            <CalendarBlank size={16} weight="regular" aria-hidden="true" className="text-ink-secondary" />
            <span className="fg-tabular font-medium whitespace-nowrap">
              <span className="hidden xl:inline">{dateLabel} · </span>
              {to12Hour(time)}
            </span>
          </div>

          <ThemeToggle preference={themePreference} onChange={onChangeTheme} />

          {/* Notification Bell */}
          <div className="relative" ref={notifContainerRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                if (!notifOpen && unreadCount > 0) onClearUnread();
              }}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              aria-expanded={notifOpen}
              className="fg-focus-ring relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-subtle bg-elevated text-ink-secondary transition-colors duration-[var(--duration-fast)] hover:bg-hover hover:text-ink-primary sm:h-9 sm:w-9"
            >
              <Bell size={17} weight="regular" aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-frame sm:top-1.5 sm:right-1.5"
                />
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Recent alert notifications"
                className="fg-glass-card absolute top-full right-0 z-[var(--z-overlay)] mt-2 w-80 rounded-[var(--radius-md)] p-3 shadow-[var(--shadow-overlay)]"
              >
                <div className="mb-2 flex items-center justify-between border-b border-subtle pb-2">
                  <span className="text-[12px] font-semibold text-ink-primary">
                    Toronto Ops Notifications
                  </span>
                  <span className="font-mono text-[11px] text-emerald-accent">
                    LIVE FEED
                  </span>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {incidents.slice(0, 3).map((inc) => (
                    <li key={inc.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectIncident(inc);
                          setNotifOpen(false);
                        }}
                        className="fg-focus-ring flex w-full flex-col rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-hover"
                      >
                        <span className="truncate text-[12px] font-medium text-ink-primary">
                          {inc.title}
                        </span>
                        <span className="font-mono text-[11px] text-ink-muted">
                          {inc.reportedAgo} · {inc.riskLevel}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <AccountMenu />

          {/* The dashboard offers Raise Alert in Quick Actions; other pages keep it here. */}
          {activeView !== 'dashboard' && (
            <>
              <span aria-hidden="true" className="hidden h-6 w-px bg-strong/60 sm:inline-block" />
              <button
                type="button"
                onClick={onRaiseAlert}
                className="fg-focus-ring fg-btn-primary hidden h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold sm:inline-flex"
              >
                <span>Raise Alert</span>
                <ArrowRight size={15} weight="bold" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
