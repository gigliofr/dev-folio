'use client';

import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { adminApi } from '@/lib/admin-api';

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-[var(--muted)]">{hint}</span>}
    </label>
  );
}

export function TextInput({ value, onChange, ...rest }: { value: string | undefined; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input {...rest} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="field" />;
}

export function TextArea({ value, onChange, rows = 3, ...rest }: { value: string | undefined; onChange: (v: string) => void; rows?: number } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  return <textarea {...rest} rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="field" />;
}

export function Panel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="card space-y-5 p-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Campo URL con pulsante di caricamento (immagini o PDF) su /api/v1/upload. */
export function UploadField({ label, value, onChange, accept = 'image/png,image/jpeg,image/webp,image/gif', hint }: { label: string; value?: string; onChange: (v: string) => void; accept?: string; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function upload(file: File) {
    setBusy(true);
    setError('');
    try {
      onChange((await adminApi.upload(file)).url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Caricamento non riuscito');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <Field label={label} hint={hint}>
      <div className="flex gap-2">
        <input value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="https://… oppure carica un file" className="field" />
        <button type="button" className="btn-secondary shrink-0" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Carico…' : 'Carica'}
        </button>
        <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </div>
      {error && <span className="mt-1 block text-xs text-[var(--tone-danger-fg)]">{error}</span>}
    </Field>
  );
}

export const LANG_LABEL: Record<string, string> = { it: 'Italiano', en: 'English' };

export const splitList = (v: string) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export function useNotice() {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const show = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    window.setTimeout(() => setNotice(null), 4000);
  };
  const view = notice ? (
    <div role="status" aria-live="polite" className={notice.ok ? 'notice-success' : 'notice-error'}>
      {notice.text}
    </div>
  ) : null;
  return { show, view };
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Operazione non riuscita');
