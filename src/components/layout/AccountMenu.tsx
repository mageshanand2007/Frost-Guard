import { useEffect, useRef, useState } from 'react';
import { CaretDown, SignOut } from '@phosphor-icons/react';
import { useAuth } from '@/auth/AuthProvider';

/** Display name, email and avatar for the signed-in Supabase user. Never a placeholder. */
export function getAccountProfile(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown>;
} | null): { name: string; email: string; initials: string; avatarUrl: string | null } {
  const meta = user?.user_metadata ?? {};
  const email = user?.email ?? '';
  const rawName = [meta.full_name, meta.name, meta.display_name].find(
    (v): v is string => typeof v === 'string' && v.trim().length > 0,
  );
  const name = rawName?.trim() || (email ? email.split('@')[0] : 'Signed-in user');
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  const initials = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : ''))
    .toUpperCase()
    .slice(0, 2) || '?';
  const avatarUrl = typeof meta.avatar_url === 'string' && meta.avatar_url ? meta.avatar_url : null;
  return { name, email, initials, avatarUrl };
}

function Avatar({ src, initials, size }: { src: string | null; initials: string; size: string }) {
  if (src) {
    return (
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        className={`${size} rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${size} inline-flex items-center justify-center rounded-full bg-action font-sans text-[12px] font-semibold text-on-action`}
    >
      {initials}
    </span>
  );
}

export function AccountMenu() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const profile = getAccountProfile(user);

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

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${profile.name}`}
        className="fg-focus-ring fg-chip inline-flex h-10 items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-left"
      >
        <Avatar src={profile.avatarUrl} initials={profile.initials} size="h-8 w-8" />
        <span className="hidden max-w-[10rem] truncate text-[12px] font-semibold text-ink-primary md:inline">
          {profile.name}
        </span>
        <CaretDown size={12} aria-hidden="true" className="hidden text-ink-muted md:inline" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="fg-glass-card absolute top-full right-0 z-[var(--z-overlay)] mt-2 w-64 rounded-[var(--radius-md)] p-2 shadow-[var(--shadow-overlay)]"
        >
          <div className="flex items-center gap-3 rounded-[var(--radius-sm)] px-2.5 py-2.5">
            <Avatar src={profile.avatarUrl} initials={profile.initials} size="h-10 w-10" />
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold text-ink-primary">{profile.name}</div>
              <div className="truncate text-[11px] text-ink-muted">{profile.email || 'No email on account'}</div>
            </div>
          </div>
          <div className="my-1 border-t border-subtle" />
          <button
            type="button"
            role="menuitem"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="fg-focus-ring flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium text-sev-critical transition-colors hover:bg-hover disabled:opacity-60"
          >
            <SignOut size={16} aria-hidden="true" />
            <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
