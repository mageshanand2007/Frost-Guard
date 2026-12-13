import { useCallback, useEffect, useState } from 'react';
import type { ThemeMode } from '@/types/shell';

const STORAGE_KEY = 'frostguard-theme';
const DEFAULT_THEME: ThemeMode = 'daylight-field';

function readInitialTheme(): ThemeMode {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'daylight-field' || attr === 'command-dark') {
    return attr;
  }
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'daylight-field' || stored === 'command-dark') {
      return stored;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return DEFAULT_THEME;
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage access restrictions
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'command-dark' ? 'daylight-field' : 'command-dark'));
  }, []);

  return { theme, setTheme, toggleTheme };
}
