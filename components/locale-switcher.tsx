'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { LOCALE_COOKIE, LOCALE_NAMES } from '@/lib/i18n';
import type { Locale } from '@/lib/site';

export function LocaleSwitcher({ locale, enabled, label }: { locale: Locale; enabled: Locale[]; label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (enabled.length < 2) return null;

  function choose(next: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => router.refresh());
  }

  return (
    <div role="group" aria-label={label} className="flex items-center rounded-control border border-[var(--line)] p-0.5 text-xs font-semibold" aria-busy={pending}>
      {enabled.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => choose(l)}
          aria-pressed={l === locale}
          title={LOCALE_NAMES[l]}
          className={`rounded-[calc(var(--radius-control)-2px)] px-2 py-1 uppercase transition ${
            l === locale ? 'bg-[var(--surface-muted)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
