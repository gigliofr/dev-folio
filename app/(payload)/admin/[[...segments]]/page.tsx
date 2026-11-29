'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi, refreshSession } from '@/lib/admin-api';
import type { Me, Providers } from '@/lib/admin-api';
import { ContactsView } from './contacts-view';
import { GitHubImport } from './github-import';
import { PostsEditor } from './posts-editor';
import { ProjectsEditor } from './projects-editor';
import { SiteEditor } from './site-editor';
import { Field, errorText } from './ui';

type Tab = 'site' | 'projects' | 'posts' | 'contacts' | 'github';

const PROVIDER_LABEL: Record<string, string> = { google: 'Google', github: 'GitHub', discord: 'Discord' };

const OAUTH_ERRORS: Record<string, string> = {
  oauth: 'Accesso esterno non riuscito, riprova.',
  forbidden: 'Questo account non è autorizzato ad amministrare il sito.'
};

export default function AdminPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [checking, setChecking] = useState(true);
  const [providers, setProviders] = useState<Providers>({ password: true, providers: [] });
  const [credentials, setCredentials] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('site');
  const [contactCount, setContactCount] = useState<number | null>(null);
  const [otherLangs, setOtherLangs] = useState<string[]>([]);
  const [projectsKey, setProjectsKey] = useState(0);

  const enter = useCallback(async () => {
    const [who, site] = await Promise.all([adminApi.me(), adminApi.site()]);
    setMe(who);
    setOtherLangs((site.locales?.enabled ?? []).filter((l) => l !== site.locales?.default));
  }, []);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('error');
    if (code) setError(OAUTH_ERRORS[code] ?? OAUTH_ERRORS.oauth);
    adminApi.providers().then(setProviders).catch(() => undefined);
    // Sessione esistente (cookie di refresh) o appena creata dal login esterno.
    refreshSession()
      .then((ok) => (ok ? enter() : undefined))
      .catch(() => undefined)
      .finally(() => setChecking(false));
  }, [enter]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminApi.login(credentials.username, credentials.password);
      setCredentials({ username: '', password: '' });
      await enter();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await adminApi.logout();
    setMe(null);
    window.location.replace('/admin');
  }

  const onCount = useCallback((n: number) => setContactCount(n), []);

  if (checking) {
    return <section className="container-shell py-16 text-sm text-[var(--muted)]">Caricamento…</section>;
  }

  if (!me) {
    return (
      <section className="container-shell py-16 md:py-20">
        <div className="card mx-auto max-w-md space-y-6 p-8">
          <div>
            <p className="eyebrow">Admin</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">Accedi</h1>
          </div>
          {error && (
            <div role="alert" className="notice-error">
              {error}
            </div>
          )}
          {providers.password && (
            <form onSubmit={login} className="space-y-4">
              <Field label="Utente">
                <input className="field" placeholder="Username" autoComplete="username" value={credentials.username} onChange={(e) => setCredentials({ ...credentials, username: e.target.value })} required />
              </Field>
              <Field label="Password">
                <input className="field" type="password" placeholder="Password" autoComplete="current-password" value={credentials.password} onChange={(e) => setCredentials({ ...credentials, password: e.target.value })} required />
              </Field>
              <button type="submit" className="btn-primary w-full" disabled={busy}>
                {busy ? 'Accesso…' : 'Accedi'}
              </button>
            </form>
          )}
          {providers.providers.length > 0 && (
            <div className="space-y-2">
              {providers.password && <p className="text-center text-xs uppercase tracking-[0.16em] text-[var(--muted)]">oppure</p>}
              {providers.providers.map((p) => (
                <a key={p} href={`/api/v1/admin/oauth/start/${p}`} className="btn-secondary w-full">
                  Accedi con {PROVIDER_LABEL[p] ?? p}
                </a>
              ))}
            </div>
          )}
          {!providers.password && providers.providers.length === 0 && <p className="text-sm text-[var(--muted)]">Nessun metodo di accesso configurato sul server.</p>}
        </div>
      </section>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'site', label: 'Sito e tema' },
    { id: 'projects', label: 'Progetti' },
    { id: 'posts', label: 'Articoli' },
    { id: 'contacts', label: `Contatti${contactCount === null ? '' : ` (${contactCount})`}` },
    { id: 'github', label: 'Import GitHub' }
  ];

  return (
    <section className="container-shell py-10 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Pannello di controllo</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Connesso come <strong className="text-[var(--text)]">{me.name || me.subject}</strong> ({me.method})
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={logout}>
          Esci
        </button>
      </div>

      <nav className="mt-8 flex gap-1 overflow-x-auto border-b border-[var(--line)]" role="tablist" aria-label="Sezioni admin">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              tab === t.id ? 'border-[var(--accent)] text-[var(--text)]' : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="mt-8" role="tabpanel">
        {tab === 'site' && <SiteEditor />}
        {tab === 'projects' && <ProjectsEditor otherLangs={otherLangs} reloadKey={projectsKey} />}
        {tab === 'posts' && <PostsEditor otherLangs={otherLangs} />}
        {tab === 'contacts' && <ContactsView onCount={onCount} />}
        {tab === 'github' && (
          <GitHubImport
            onImported={() => {
              setProjectsKey((k) => k + 1);
            }}
          />
        )}
      </div>
    </section>
  );
}
