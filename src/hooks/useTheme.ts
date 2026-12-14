import { useEffect, useState } from 'react';
import type { ThemeMode } from '@/types/shell';

/** What the user chose. `system` follows the operating system's dark-mode setting. */
export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'frostguard-theme-preference';
const DEFAULT_PREFERENCE: ThemePreference = 'light';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function isPreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

function readStoredPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isPreference(stored)) return stored;
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); fall back to the default.
  }
  return DEFAULT_PREFERENCE;
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(DARK_QUERY).matches;
}

/** Maps a preference (plus the current OS setting) to the palette applied to <html>. */
export function resolveTheme(preference: ThemePreference, osPrefersDark: boolean): ThemeMode {
  if (preference === 'dark') return 'command-dark';
  if (preference === 'light') return 'daylight-field';
  return osPrefersDark ? 'command-dark' : 'daylight-field';
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(readStoredPreference);
  const [osPrefersDark, setOsPrefersDark] = useState<boolean>(systemPrefersDark);

  // Track OS changes so "System" updates live while the app is open.
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onChange = (event: MediaQueryListEvent) => setOsPrefersDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const theme = resolveTheme(preference, osPrefersDark);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Ignore storage access restrictions
    }
  }, [preference]);

  return { preference, setPreference, theme };
}
