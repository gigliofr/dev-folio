'use client';

import { useTheme } from './theme-provider';

export function ThemeToggle({ labels }: { labels: { toDark: string; toLight: string; label: string } }) {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'light' ? labels.toDark : labels.toLight;

  return (
    <button type="button" onClick={toggleTheme} className="btn-ghost h-9 w-9 p-0" aria-label={next} title={next}>
      {theme === 'light' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}
