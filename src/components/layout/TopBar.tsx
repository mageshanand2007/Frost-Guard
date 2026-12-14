import { useEffect, useRef, useState } from 'react';
import type { ComponentType, RefObject } from 'react';
import {
  ArrowRight,
  Bell,
  Broadcast,
  GlobeHemisphereWest,
  FileText,
  House,
  List,
  MapTrifold,
  Stack,
  TrendUp,
  Warning,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import { SignOut } from '@phosphor-icons/react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/auth/AuthProvider';
import { useTorontoClock } from '@/hooks/useTorontoClock';
import type {
  NavRoute,
  ThemeMode,
  WinterIncident,
  WorkspaceViewId,
} from '@/types/shell';

interface TopBarProps {
  routes: NavRoute[];
  activeView: WorkspaceViewId;
  onSelectView: (view: WorkspaceViewId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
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

export function TopBar({
  routes,
  activeView,
  onSelectView,
  theme,
  onToggleTheme,
  onOpenMobileNav,
  mobileNavTriggerRef,
  incidents,
  unreadCount,
  onClearUnread,
  onSelectIncident,
  onRaiseAlert,
}: TopBarProps) {
  const { time, zone } = useTorontoClock();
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
            <span className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center">
              <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <defs>
                  <linearGradient id="fg-logo-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#55B8F5" />
                    <stop offset="1" stopColor="#168BEB" />
                  </linearGradient>
                </defs>
                <path
                  d="M20 2 L35.6 11 V29 L20 38 L4.4 29 V11 Z"
                  fill="url(#fg-logo-grad)"
                />
              </svg>
              <svg
                viewBox="0 0 24 24"
                className="relative h-5 w-5"
                fill="none"
                stroke="#fff"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
                <path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5M4 10.4l3.4.9-.9 3.4M20 13.6l-3.4-.9.9-3.4" />
              </svg>
            </span>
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
                className={`fg-focus-ring inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold whitespace-nowrap transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] xl:px-3 xl:text-[13px] min-[1720px]:gap-2 ${
                  isActive
                    ? 'border border-emerald-border bg-surface-solid text-emerald-accent shadow-[0_4px_14px_rgb(14_95_216_/_0.14)]'
                    : 'border border-transparent text-ink-secondary hover:bg-hover hover:text-ink-primary'
                }`}
              >
                <Icon
                  size={15}
                  weight="regular"
                  aria-hidden="true"
                  className={`hidden min-[1720px]:inline-block ${isActive ? 'text-emerald-accent' : 'text-ink-muted'}`}
                />
                <span>{route.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Location Pill + Clock + Theme + Notifications + Avatar */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            className="fg-chip hidden items-center gap-2 rounded-full px-2.5 py-1.5 text-[12px] text-ink-secondary md:inline-flex xl:px-3"
            aria-label="Operating region and Toronto local time"
          >
            <GlobeHemisphereWest
              size={16}
              weight="regular"
              aria-hidden="true"
              className="text-emerald-accent"
            />
            <span className="hidden font-medium text-ink-primary min-[1720px]:inline">Toronto, ON</span>
            <span className="hidden h-3 w-px bg-subtle min-[1720px]:inline-block" aria-hidden="true" />
            <span className="fg-tabular hidden font-mono text-[11px] text-ink-muted xl:inline">
              {time} {zone}
            </span>
          </div>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <SignOutButton />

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

          <div
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-strong bg-elevated font-sans text-[12px] font-semibold text-ink-primary"
            title="Operations Duty Officer (MA)"
            aria-label="Operator initials MA"
          >
            MA
          </div>

          <span aria-hidden="true" className="hidden h-6 w-px bg-strong/60 sm:inline-block" />

          <button
            type="button"
            onClick={onRaiseAlert}
            className="fg-focus-ring fg-btn-primary hidden h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold sm:inline-flex"
          >
            <span>Raise Alert</span>
            <ArrowRight size={15} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

function SignOutButton() {
  const { user, signOut } = useAuth();
  return (
    <button
      type="button"
      onClick={() => void signOut()}
      title={user?.email ? `Signed in as ${user.email} — sign out` : 'Sign out'}
      aria-label="Sign out"
      className="fg-focus-ring fg-btn-outline inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold sm:h-10 sm:min-w-0"
    >
      <SignOut size={15} weight="regular" aria-hidden="true" className="text-emerald-accent" />
      <span className="hidden xl:inline">Sign out</span>
    </button>
  );
}
