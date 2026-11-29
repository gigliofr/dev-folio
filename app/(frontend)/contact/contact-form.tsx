'use client';

import { useState } from 'react';
import { submitContact } from '@/lib/admin-api';
import type { Dictionary } from '@/lib/i18n';

export function ContactForm({ t }: { t: Dictionary['contact'] }) {
  const [form, setForm] = useState({ name: '', email: '', message: '', website: '' });
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const update = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    const status = await submitContact(form);
    if (status === 201) {
      setResult({ ok: true, text: t.ok });
      setForm({ name: '', email: '', message: '', website: '' });
    } else {
      setResult({ ok: false, text: status === 429 ? t.rateLimited : status === 400 ? t.invalid : t.error });
    }
    setLoading(false);
  }

  return (
    <div className="card p-6 md:p-8">
      <form onSubmit={onSubmit} className="space-y-5" aria-busy={loading}>
        <div>
          <label htmlFor="contact-name" className="label">{t.name}</label>
          <input id="contact-name" name="name" value={form.name} onChange={update} placeholder={t.namePlaceholder} className="field" required maxLength={120} autoComplete="name" disabled={loading} />
        </div>
        <div>
          <label htmlFor="contact-email" className="label">{t.email}</label>
          <input id="contact-email" type="email" name="email" value={form.email} onChange={update} placeholder={t.emailPlaceholder} className="field" required autoComplete="email" disabled={loading} />
        </div>
        <div>
          <label htmlFor="contact-message" className="label">{t.message}</label>
          <textarea id="contact-message" name="message" value={form.message} onChange={update} placeholder={t.messagePlaceholder} rows={6} className="field" required minLength={10} maxLength={5000} disabled={loading} />
        </div>
        {/* Campo trappola per i bot: invisibile e fuori dal tab order. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
          <label htmlFor="contact-website">Website</label>
          <input id="contact-website" name="website" value={form.website} onChange={update} tabIndex={-1} autoComplete="off" />
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? t.sending : t.send}
        </button>
      </form>
      {result && (
        <div role="status" aria-live="polite" className={`mt-4 ${result.ok ? 'notice-success' : 'notice-error'}`}>
          {result.text}
        </div>
      )}
    </div>
  );
}
