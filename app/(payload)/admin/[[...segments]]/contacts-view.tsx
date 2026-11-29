'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import type { Contact } from '@/lib/admin-api';
import { errorText } from './ui';

const PAGE = 10;

export function ContactsView({ onCount }: { onCount: (n: number) => void }) {
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    adminApi
      .contacts()
      .then((c) => {
        setContacts(c);
        onCount(c.length);
      })
      .catch((e) => setError(errorText(e)));
  }, [onCount]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (contacts ?? [])
      .filter((c) => !q || `${c.name} ${c.email} ${c.message}`.toLowerCase().includes(q))
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  }, [contacts, query]);

  if (error) return <div className="notice-error">{error}</div>;
  if (!contacts) return <p className="text-sm text-[var(--muted)]">Caricamento…</p>;

  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const slice = shown.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <div className="space-y-4">
      <input type="search" className="field max-w-sm" placeholder="Cerca nei messaggi" aria-label="Cerca nei messaggi" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
      {slice.length === 0 && <div className="card p-6 text-sm text-[var(--muted)]">Nessun messaggio.</div>}
      <ul className="space-y-3">
        {slice.map((c, i) => (
          <li key={`${c.email}-${c.createdAt}-${i}`} className="card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium">
                {c.name} <span className="text-sm font-normal text-[var(--muted)]">&lt;{c.email}&gt;</span>
              </p>
              {c.createdAt && <time className="text-xs text-[var(--muted)]">{new Date(c.createdAt).toLocaleString('it-IT')}</time>}
            </div>
            <p className="mt-3 whitespace-pre-line text-sm leading-6">{c.message}</p>
            <a className="mt-3 inline-block text-sm font-medium text-[var(--link)] hover:underline" href={`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent('Re: il tuo messaggio')}`}>
              Rispondi
            </a>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="flex items-center gap-3 text-sm">
          <button type="button" className="btn-secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Precedenti
          </button>
          <span className="text-[var(--muted)]">
            {page + 1} / {pages}
          </span>
          <button type="button" className="btn-secondary" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
            Successivi
          </button>
        </div>
      )}
    </div>
  );
}
