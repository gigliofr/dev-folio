'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import type { Post, PostSection, PostText } from '@/lib/content';
import { Field, LANG_LABEL, Panel, TextArea, TextInput, errorText, splitList, useNotice } from './ui';

// Il corpo si scrive in un formato minimo: "## Titolo" apre una sezione,
// le righe vuote separano i paragrafi, "- " crea un elenco puntato.
export function sectionsToText(sections: PostSection[] = []) {
  return sections
    .map((s) => [`## ${s.heading}`, ...s.paragraphs, ...(s.bullets?.length ? [s.bullets.map((b) => `- ${b}`).join('\n')] : [])].join('\n\n'))
    .join('\n\n');
}

export function textToSections(text: string): PostSection[] {
  const sections: PostSection[] = [];
  let current: PostSection | null = null;
  for (const block of text.replace(/\r/g, '').split(/\n{2,}/)) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('## ')) {
      current = { heading: trimmed.slice(3).trim(), paragraphs: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { heading: '', paragraphs: [] };
      sections.push(current);
    }
    const lines = trimmed.split('\n');
    if (lines.every((l) => l.trim().startsWith('- '))) {
      current.bullets = [...(current.bullets ?? []), ...lines.map((l) => l.trim().slice(2).trim())];
    } else {
      current.paragraphs.push(lines.join(' '));
    }
  }
  return sections;
}

type Draft = { original: string | null; post: Post; tags: string; body: string; bodies: Record<string, string> };

const today = () => new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });

export function PostsEditor({ otherLangs }: { otherLangs: string[] }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const notice = useNotice();

  const load = useCallback(() => {
    adminApi
      .posts()
      .then(setPosts)
      .catch((e) => notice.show(false, errorText(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(load, [load]);

  function open(post: Post | null) {
    const p: Post = post ?? { title: '', slug: '', excerpt: '', category: '', readTime: '', publishedAt: today(), tags: [], sections: [], translations: {} };
    const bodies: Record<string, string> = {};
    for (const [lang, t] of Object.entries(p.translations ?? {})) bodies[lang] = sectionsToText(t.sections);
    setDraft({ original: post?.slug ?? null, post: { ...p, translations: p.translations ?? {} }, tags: p.tags.join(', '), body: sectionsToText(p.sections), bodies });
  }

  async function save() {
    if (!draft) return;
    const translations: Record<string, PostText> = {};
    for (const [lang, t] of Object.entries(draft.post.translations ?? {})) {
      const sections = textToSections(draft.bodies[lang] ?? '');
      translations[lang] = { ...t, sections: sections.length ? sections : undefined };
    }
    const post: Post = { ...draft.post, tags: splitList(draft.tags), sections: textToSections(draft.body), translations };
    try {
      if (draft.original) await adminApi.updatePost(draft.original, post);
      else await adminApi.createPost(post);
      notice.show(true, 'Articolo salvato.');
      setDraft(null);
      load();
    } catch (e) {
      notice.show(false, errorText(e));
    }
  }

  async function remove(p: Post) {
    if (!window.confirm(`Eliminare definitivamente "${p.title}"?`)) return;
    try {
      await adminApi.deletePost(p.slug);
      load();
    } catch (e) {
      notice.show(false, errorText(e));
    }
  }

  if (draft) {
    const p = draft.post;
    const set = (patch: Partial<Post>) => setDraft({ ...draft, post: { ...p, ...patch } });
    const setT = (lang: string, patch: Partial<PostText>) => set({ translations: { ...p.translations, [lang]: { ...(p.translations?.[lang] ?? {}), ...patch } } });
    return (
      <div className="space-y-6">
        <Panel title={draft.original ? `Modifica: ${draft.original}` : 'Nuovo articolo'}>
          <Field label="Titolo">
            <TextInput value={p.title} onChange={(title) => set({ title })} required />
          </Field>
          <Field label="Sommario">
            <TextArea rows={2} value={p.excerpt} onChange={(excerpt) => set({ excerpt })} />
          </Field>
          <div className="grid gap-4 md:grid-cols-4">
            <Field label="Categoria">
              <TextInput value={p.category} onChange={(category) => set({ category })} />
            </Field>
            <Field label="Tempo di lettura">
              <TextInput value={p.readTime} onChange={(readTime) => set({ readTime })} placeholder="4 min" />
            </Field>
            <Field label="Data">
              <TextInput value={p.publishedAt} onChange={(publishedAt) => set({ publishedAt })} />
            </Field>
            <Field label="Tag" hint="Separati da virgola.">
              <TextInput value={draft.tags} onChange={(tags) => setDraft({ ...draft, tags })} />
            </Field>
          </div>
          <Field label="Testo" hint='"## Titolo" apre una sezione, riga vuota tra i paragrafi, "- " per gli elenchi.'>
            <TextArea rows={16} value={draft.body} onChange={(body) => setDraft({ ...draft, body })} className="field font-mono text-[13px]" />
          </Field>
        </Panel>

        {otherLangs.map((lang) => (
          <Panel key={lang} title={`Traduzione — ${LANG_LABEL[lang] ?? lang}`} description="Vuoto = testo della lingua predefinita.">
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Titolo">
                <TextInput value={p.translations?.[lang]?.title} onChange={(title) => setT(lang, { title })} />
              </Field>
              <Field label="Categoria">
                <TextInput value={p.translations?.[lang]?.category} onChange={(category) => setT(lang, { category })} />
              </Field>
              <Field label="Tempo di lettura">
                <TextInput value={p.translations?.[lang]?.readTime} onChange={(readTime) => setT(lang, { readTime })} />
              </Field>
            </div>
            <Field label="Sommario">
              <TextArea rows={2} value={p.translations?.[lang]?.excerpt} onChange={(excerpt) => setT(lang, { excerpt })} />
            </Field>
            <Field label="Testo">
              <TextArea
                rows={12}
                value={draft.bodies[lang]}
                onChange={(v) => setDraft({ ...draft, bodies: { ...draft.bodies, [lang]: v }, post: { ...p, translations: { ...p.translations, [lang]: { ...(p.translations?.[lang] ?? {}) } } } })}
                className="field font-mono text-[13px]"
              />
            </Field>
          </Panel>
        ))}

        <div className="flex items-center gap-3">
          <button type="button" className="btn-primary" onClick={save}>
            Salva articolo
          </button>
          <button type="button" className="btn-secondary" onClick={() => setDraft(null)}>
            Annulla
          </button>
          <div className="flex-1">{notice.view}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button type="button" className="btn-primary" onClick={() => open(null)}>
          Nuovo articolo
        </button>
        <div className="flex-1">{notice.view}</div>
      </div>
      <div className="card divide-y divide-[var(--line)]">
        {posts.length === 0 && <p className="p-6 text-sm text-[var(--muted)]">Nessun articolo.</p>}
        {posts.map((p) => (
          <div key={p.slug} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{p.title}</p>
              <p className="truncate text-xs text-[var(--muted)]">
                /{p.slug} · {p.category} · {p.publishedAt}
              </p>
            </div>
            <button type="button" className="btn-secondary" onClick={() => open(p)}>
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
