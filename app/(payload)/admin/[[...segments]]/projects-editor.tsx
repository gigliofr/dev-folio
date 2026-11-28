'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import type { Project } from '@/lib/content';
import { Field, LANG_LABEL, Panel, TextArea, TextInput, UploadField, errorText, splitList, useNotice } from './ui';

const empty = (): Project => ({
  title: '',
  slug: '',
  descriptionShort: '',
  descriptionLong: '',
  technologies: [],
  status: 'draft',
  featured: false,
  year: String(new Date().getFullYear()),
  image: '',
  translations: {}
});

const STATUS_LABEL: Record<Project['status'], string> = { draft: 'Bozza', published: 'Pubblicato', archived: 'Archiviato' };
const STATUS_TONE: Record<Project['status'], string> = {
  draft: 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning-fg)]',
  published: 'bg-[var(--tone-success-bg)] text-[var(--tone-success-fg)]',
  archived: 'bg-[var(--tone-neutral-bg)] text-[var(--tone-neutral-fg)]'
};

export function ProjectsEditor({ otherLangs, reloadKey }: { otherLangs: string[]; reloadKey: number }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [editing, setEditing] = useState<{ original: string | null; project: Project; tech: string } | null>(null);
  const [filter, setFilter] = useState<'all' | Project['status']>('all');
  const notice = useNotice();

  const load = useCallback(() => {
    adminApi
      .projects()
      .then(setProjects)
      .catch((e) => notice.show(false, errorText(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(load, [load, reloadKey]);

  async function save() {
    if (!editing) return;
    const p = { ...editing.project, technologies: splitList(editing.tech) };
    try {
      if (editing.original) await adminApi.updateProject(editing.original, p);
      else await adminApi.createProject(p);
      notice.show(true, 'Progetto salvato.');
      setEditing(null);
      load();
    } catch (e) {
      notice.show(false, errorText(e));
    }
  }

  async function remove(p: Project) {
    if (!window.confirm(`Eliminare definitivamente "${p.title}"?`)) return;
    try {
      await adminApi.deleteProject(p.slug);
      load();
    } catch (e) {
      notice.show(false, errorText(e));
    }
  }

  async function quickStatus(p: Project, status: Project['status']) {
    try {
      await adminApi.updateProject(p.slug, { ...p, status });
      load();
    } catch (e) {
      notice.show(false, errorText(e));
    }
  }

  if (editing) {
    const p = editing.project;
    const set = (patch: Partial<Project>) => setEditing({ ...editing, project: { ...p, ...patch } });
    const setT = (lang: string, patch: Record<string, string>) => set({ translations: { ...p.translations, [lang]: { ...(p.translations?.[lang] ?? {}), ...patch } } });
    return (
      <div className="space-y-6">
        <Panel title={editing.original ? `Modifica: ${editing.original}` : 'Nuovo progetto'}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Titolo">
              <TextInput value={p.title} onChange={(title) => set({ title })} required />
            </Field>
            <Field label="Slug (URL)" hint={editing.original ? 'Cambiarlo rompe i link già condivisi.' : 'Vuoto: ricavato dal titolo.'}>
              <TextInput value={p.slug} onChange={(slug) => set({ slug })} />
            </Field>
          </div>
          <Field label="Descrizione breve">
            <TextArea rows={2} value={p.descriptionShort} onChange={(descriptionShort) => set({ descriptionShort })} />
          </Field>
          <Field label="Descrizione completa">
            <TextArea rows={6} value={p.descriptionLong} onChange={(descriptionLong) => set({ descriptionLong })} />
          </Field>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Tecnologie" hint="Separate da virgola.">
              <TextInput value={editing.tech} onChange={(tech) => setEditing({ ...editing, tech })} />
            </Field>
            <Field label="Anno">
              <TextInput value={p.year} onChange={(year) => set({ year })} />
            </Field>
            <Field label="Stato">
              <select className="field" value={p.status} onChange={(e) => set({ status: e.target.value as Project['status'] })}>
                {Object.entries(STATUS_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!p.featured} onChange={(e) => set({ featured: e.target.checked })} /> In evidenza in home
          </label>
          <UploadField label="Immagine" value={p.image} onChange={(image) => set({ image })} />
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Demo / sito">
              <TextInput type="url" value={p.liveUrl} onChange={(liveUrl) => set({ liveUrl })} />
            </Field>
            <Field label="Repository">
              <TextInput type="url" value={p.githubUrl} onChange={(githubUrl) => set({ githubUrl })} />
            </Field>
          </div>
        </Panel>

        {otherLangs.map((lang) => (
          <Panel key={lang} title={`Traduzione — ${LANG_LABEL[lang] ?? lang}`} description="Vuoto = testo della lingua predefinita.">
            <Field label="Titolo">
              <TextInput value={p.translations?.[lang]?.title} onChange={(title) => setT(lang, { title })} />
            </Field>
            <Field label="Descrizione breve">
              <TextArea rows={2} value={p.translations?.[lang]?.descriptionShort} onChange={(descriptionShort) => setT(lang, { descriptionShort })} />
            </Field>
            <Field label="Descrizione completa">
              <TextArea rows={6} value={p.translations?.[lang]?.descriptionLong} onChange={(descriptionLong) => setT(lang, { descriptionLong })} />
            </Field>
          </Panel>
        ))}

        <div className="flex items-center gap-3">
          <button type="button" className="btn-primary" onClick={save}>
            Salva progetto
          </button>
          <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
            Annulla
          </button>
          <div className="flex-1">{notice.view}</div>
        </div>
      </div>
    );
  }

  const shown = projects.filter((p) => filter === 'all' || p.status === filter);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={() => setEditing({ original: null, project: empty(), tech: '' })}>
          Nuovo progetto
        </button>
        <select className="field w-auto" aria-label="Filtra per stato" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="all">Tutti ({projects.length})</option>
          {Object.entries(STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l} ({projects.filter((p) => p.status === v).length})
            </option>
          ))}
        </select>
        <div className="flex-1">{notice.view}</div>
      </div>
      <div className="card divide-y divide-[var(--line)]">
        {shown.length === 0 && <p className="p-6 text-sm text-[var(--muted)]">Nessun progetto.</p>}
        {shown.map((p) => (
          <div key={p.slug} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {p.title} {p.featured && <span className="chip ml-1">in evidenza</span>}
                {p.source === 'github' && <span className="chip-neutral ml-1">GitHub</span>}
              </p>
              <p className="truncate text-xs text-[var(--muted)]">/{p.slug} · {p.year} · {p.technologies.join(', ')}</p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_TONE[p.status]}`}>{STATUS_LABEL[p.status]}</span>
            {p.status !== 'published' && (
              <button type="button" className="btn-ghost" onClick={() => quickStatus(p, 'published')}>
                Pubblica
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={() => setEditing({ original: p.slug, project: { ...p, translations: p.translations ?? {} }, tech: p.technologies.join(', ') })}>
              Modifica
            </button>
            <button type="button" className="btn-danger" onClick={() => remove(p)}>
              Elimina
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
