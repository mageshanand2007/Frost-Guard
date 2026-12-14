import { useState, type FormEvent } from 'react';
import { SignIn } from '@phosphor-icons/react';
import { FrostBackdrop } from '@/components/layout/FrostBackdrop';
import { useAuth } from '@/auth/AuthProvider';

const INPUT =
  'fg-focus-ring w-full rounded-[var(--radius-sm)] border border-strong bg-surface-solid px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted outline-none disabled:opacity-60';

export function LoginScreen() {
  const { configured, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    configured ? null : 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
  );
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const message = await signIn(email, password);
    setBusy(false);
    if (message) setError(message);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas px-4 text-ink-primary">
      <FrostBackdrop />
      <main className="fg-app-layer w-full max-w-sm">
        <form
          onSubmit={onSubmit}
          aria-labelledby="login-heading"
          className="fg-glass-card flex flex-col gap-4 rounded-[var(--radius-xl)] p-6"
        >
          <div className="flex items-center gap-3">
            <span className="fg-tile fg-tile-blue h-11 w-11 shrink-0">
              <SignIn size={22} weight="fill" aria-hidden="true" />
            </span>
            <div>
              <h1 id="login-heading" className="fg-heading text-[20px] leading-7 font-extrabold">
                FrostGuard AI
              </h1>
              <p className="text-[12px] text-ink-muted">Sign in to the operations console</p>
            </div>
          </div>

          <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-ink-secondary">
            Email
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              disabled={!configured || busy}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-ink-secondary">
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              disabled={!configured || busy}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-[var(--radius-sm)] border border-sev-critical-border bg-sev-critical-bg px-3 py-2 text-[12px] text-sev-critical">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!configured || busy}
            className="fg-focus-ring fg-btn-primary h-11 rounded-[var(--radius-sm)] text-[13px] font-semibold text-on-action disabled:opacity-60"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </main>
    </div>
  );
}
