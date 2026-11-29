'use client';

import { useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import { Field, Panel, TextInput, errorText } from './ui';

export function GitHubImport({ onImported }: { onImported: () => void }) {
  const [username, setUsername] = useState('');
  const [includeForks, setIncludeForks] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string; created?: string[] } | null>(null);

  async function run() {
    setBusy(true);
    setResult(null);
    try {
      const res = await adminApi.importGitHub(username.trim(), includeForks);
      setResult({
        ok: true,
        text: res.created.length ? `Creati ${res.created.length} progetti in bozza, ${res.skipped} saltati.` : `Nessun progetto nuovo (${res.skipped} già presenti o esclusi).`,
        created: res.created
      });
      if (res.created.length) onImported();
    } catch (e) {
      setResult({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Importa da GitHub"
      description="Crea una bozza per ogni repository pubblico non ancora presente: nome, descrizione, linguaggio e topic, sito e anno. Rilanciarlo non crea doppioni. Le bozze vanno riviste e pubblicate dalla scheda Progetti."
    >
      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <Field label="Utente GitHub" hint="Vuoto = quello configurato sul server (GITHUB_USER).">
          <TextInput value={username} onChange={setUsername} placeholder="es. gigliofr" autoComplete="off" />
        </Field>
        <button type="button" className="btn-primary" disabled={busy} onClick={run}>
          {busy ? 'Importazione…' : 'Importa'}
        </button>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={includeForks} onChange={(e) => setIncludeForks(e.target.checked)} /> Includi i fork
      </label>
      {result && (
        <div role="status" className={result.ok ? 'notice-success' : 'notice-error'}>
          {result.text}
          {result.created && result.created.length > 0 && <p className="mt-1 text-xs opacity-80">{result.created.join(', ')}</p>}
        </div>
      )}
    </Panel>
  );
}
