'use client';

import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

type Mode = 'light' | 'dark';

type ThemeContextValue = { theme: Mode; toggleTheme: () => void };

const ThemeContext = createContext<ThemeContextValue | null>(null);

function initialMode(defaultMode: string): Mode {
  const current = document.documentElement.dataset.theme;
  if (current === 'light' || current === 'dark') return current;
  if (defaultMode === 'light' || defaultMode === 'dark') return defaultMode;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children, defaultMode = 'system' }: { children: ReactNode; defaultMode?: string }) {
  const [theme, setTheme] = useState<Mode>('light');

  useEffect(() => setTheme(initialMode(defaultMode)), [defaultMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      toggleTheme: () => {
        const next: Mode = theme === 'light' ? 'dark' : 'light';
        setTheme(next);
        document.documentElement.dataset.theme = next;
        try {
          window.localStorage.setItem('devfolio-theme', next);
        } catch {
          // archiviazione non disponibile: la scelta vale solo per questa pagina
        }
      }
    }),
    [theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
