'use client';

import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import type { Stat } from '@/lib/content';
import { FONTS, LOCALES, SECTIONS } from '@/lib/site';
import type { Locale, Site, SiteText, SocialLink } from '@/lib/site';
import { fontStack } from '@/lib/theme';
import { Field, LANG_LABEL, Panel, TextArea, TextInput, UploadField, errorText, splitList, useNotice } from './ui';

const SECTION_LABEL: Record<string, string> = { about: 'Chi sono', projects: 'Progetti', blog: 'Blog', contact: 'Contatti' };
const SOCIAL_KINDS = ['github', 'linkedin', 'x', 'mastodon', 'bluesky', 'youtube', 'instagram', 'website', 'email'];

/** Applica subito il tema alla pagina per un'anteprima (diventa definitivo solo salvando). */
function preview(site: Site) {
  const root = document.documentElement;
  if (/^#[0-9a-f]{6}$/i.test(site.theme.accent)) root.style.setProperty('--accent', site.theme.accent);
  root.style.setProperty('--font-sans', fontStack(site.theme.fontSans));
  root.style.setProperty('--font-display', fontStack(site.theme.fontDisplay));
  root.dataset.radius = site.theme.radius;
}

export function SiteEditor() {
  const [site, setSite] = useState<Site | null>(null);
  const [stats, setStats] = useState<Stat[]>([]);
  const [skills, setSkills] = useState('');
  const [saving, setSaving] = useState(false);
  const notice = useNotice();

  useEffect(() => {
    Promise.all([adminApi.site(), adminApi.stats(), adminApi.skills()])
      .then(([s, st, sk]) => {
        setSite({ ...s, social: s.social ?? [], hiddenSections: s.hiddenSections ?? [], translations: s.translations ?? {} });
        setStats(st ?? []);
        setSkills((sk ?? []).join(', '));
      })
      .catch((e) => notice.show(false, errorText(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (site) preview(site);
  }, [site]);

  if (!site) return <p className="text-sm text-[var(--muted)]">Caricamento…</p>;

  const set = (patch: Partial<Site>) => setSite({ ...site, ...patch });
  const setOwner = (patch: Partial<Site['owner']>) => set({ owner: { ...site.owner, ...patch } });
  const setTheme = (patch: Partial<Site['theme']>) => set({ theme: { ...site.theme, ...patch } });
  const setSocial = (i: number, patch: Partial<SocialLink>) => set({ social: site.social.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const setText = (lang: string, patch: Partial<SiteText>) =>
    set({ translations: { ...site.translations, [lang]: { ...(site.translations?.[lang] ?? {}), ...patch } } });
  const otherLangs = site.locales.enabled.filter((l) => l !== site.locales.default);

  async function save() {
    if (!site) return;
    setSaving(true);
    try {
      const [saved] = await Promise.all([
        adminApi.saveSite(site),
        adminApi.saveStats(stats.filter((s) => s.label.trim() || s.value.trim())),
        adminApi.saveSkills(splitList(skills))
      ]);
      setSite({ ...saved, translations: saved.translations ?? {} });
      notice.show(true, 'Impostazioni salvate e pubblicate.');
    } catch (e) {
      notice.show(false, errorText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Panel title="Identità" description="Nome e testi principali, nella lingua predefinita del sito.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nome del sito">
            <TextInput value={site.name} onChange={(name) => set({ name })} required />
          </Field>
          <Field label="Slogan (titolo della home)">
            <TextInput value={site.tagline} onChange={(tagline) => set({ tagline })} />
          </Field>
        </div>
        <Field label="Descrizione">
          <TextArea value={site.description} onChange={(description) => set({ description })} />
        </Field>
        <UploadField label="Logo" value={site.logoUrl} onChange={(logoUrl) => set({ logoUrl })} hint="Quadrato, PNG o WebP. Vuoto: iniziale del nome su colore accento." />
      </Panel>

      <Panel title="Proprietario" description="Chi c'è dietro il portfolio: compare in home e nella pagina Chi sono.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nome">
            <TextInput value={site.owner.name} onChange={(name) => setOwner({ name })} />
          </Field>
          <Field label="Ruolo">
            <TextInput value={site.owner.role} onChange={(role) => setOwner({ role })} />
          </Field>
          <Field label="Sede">
            <TextInput value={site.owner.location} onChange={(location) => setOwner({ location })} />
          </Field>
          <Field label="Email">
            <TextInput type="email" value={site.owner.email} onChange={(email) => setOwner({ email })} />
          </Field>
        </div>
        <Field label="Bio">
          <TextArea rows={5} value={site.owner.bio} onChange={(bio) => setOwner({ bio })} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <UploadField label="Foto" value={site.owner.avatarUrl} onChange={(avatarUrl) => setOwner({ avatarUrl })} />
          <UploadField label="CV (PDF)" value={site.cvUrl} onChange={(cvUrl) => set({ cvUrl })} accept="application/pdf" />
        </div>
      </Panel>

      <Panel title="Tema" description="Le modifiche si vedono subito in questa pagina; diventano pubbliche salvando.">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Colore accento">
            <div className="flex gap-2">
              <input type="color" aria-label="Scegli colore" value={site.theme.accent} onChange={(e) => setTheme({ accent: e.target.value })} className="h-11 w-14 shrink-0 cursor-pointer rounded-control border border-[var(--line)] bg-[var(--surface)] p-1" />
              <TextInput value={site.theme.accent} onChange={(accent) => setTheme({ accent })} pattern="#[0-9a-fA-F]{6}" />
            </div>
          </Field>
          <Field label="Font del testo">
            <select className="field" value={site.theme.fontSans} onChange={(e) => setTheme({ fontSans: e.target.value })}>
              {FONTS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </Field>
          <Field label="Font dei titoli">
            <select className="field" value={site.theme.fontDisplay} onChange={(e) => setTheme({ fontDisplay: e.target.value })}>
              {FONTS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </Field>
          <Field label="Arrotondamento">
            <select className="field" value={site.theme.radius} onChange={(e) => setTheme({ radius: e.target.value as Site['theme']['radius'] })}>
              <option value="sm">Squadrato</option>
              <option value="md">Medio</option>
              <option value="lg">Morbido</option>
            </select>
          </Field>
          <Field label="Modalità predefinita">
            <select className="field" value={site.theme.defaultMode} onChange={(e) => setTheme({ defaultMode: e.target.value as Site['theme']['defaultMode'] })}>
              <option value="system">Come il dispositivo</option>
              <option value="light">Chiara</option>
              <option value="dark">Scura</option>
            </select>
          </Field>
        </div>
      </Panel>

      <Panel title="Sezioni e lingue">
        <fieldset>
          <legend className="label">Sezioni visibili</legend>
          <div className="flex flex-wrap gap-4">
            {SECTIONS.map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!site.hiddenSections.includes(s)}
                  onChange={(e) => set({ hiddenSections: e.target.checked ? site.hiddenSections.filter((h) => h !== s) : [...site.hiddenSections, s] })}
                />
                {SECTION_LABEL[s]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 md:grid-cols-2">
          <fieldset>
            <legend className="label">Lingue attive</legend>
            <div className="flex gap-4">
              {LOCALES.map((l) => (
                <label key={l} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={site.locales.enabled.includes(l)}
                    disabled={l === site.locales.default}
                    onChange={(e) =>
                      set({ locales: { ...site.locales, enabled: e.target.checked ? [...site.locales.enabled, l] : site.locales.enabled.filter((x) => x !== l) } })
                    }
                  />
                  {LANG_LABEL[l]}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Lingua predefinita" hint="I testi qui sopra sono in questa lingua; le altre si traducono sotto.">
            <select
              className="field"
              value={site.locales.default}
              onChange={(e) => {
                const def = e.target.value as Locale;
                set({ locales: { default: def, enabled: site.locales.enabled.includes(def) ? site.locales.enabled : [...site.locales.enabled, def] } });
              }}
            >
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {LANG_LABEL[l]}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Panel>

      {otherLangs.map((lang) => (
        <Panel key={lang} title={`Traduzione — ${LANG_LABEL[lang]}`} description="I campi vuoti mostrano il testo della lingua predefinita.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Slogan">
              <TextInput value={site.translations?.[lang]?.tagline} onChange={(tagline) => setText(lang, { tagline })} />
            </Field>
            <Field label="Ruolo">
              <TextInput value={site.translations?.[lang]?.role} onChange={(role) => setText(lang, { role })} />
            </Field>
          </div>
          <Field label="Descrizione">
            <TextArea value={site.translations?.[lang]?.description} onChange={(description) => setText(lang, { description })} />
          </Field>
          <Field label="Bio">
            <TextArea rows={5} value={site.translations?.[lang]?.bio} onChange={(bio) => setText(lang, { bio })} />
          </Field>
          <UploadField label="CV in questa lingua (PDF)" value={site.translations?.[lang]?.cvUrl} onChange={(cvUrl) => setText(lang, { cvUrl })} accept="application/pdf" />
        </Panel>
      ))}

      <Panel title="Link social">
        <div className="space-y-3">
          {site.social.map((s, i) => (
            <div key={i} className="grid gap-2 md:grid-cols-[10rem_12rem_1fr_auto]">
              <select className="field" aria-label="Tipo" value={s.kind} onChange={(e) => setSocial(i, { kind: e.target.value })}>
                {SOCIAL_KINDS.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <TextInput aria-label="Etichetta" placeholder="Etichetta" value={s.label} onChange={(label) => setSocial(i, { label })} />
              <TextInput aria-label="URL" placeholder="https://… o mailto:…" value={s.url} onChange={(url) => setSocial(i, { url })} />
              <button type="button" className="btn-ghost" onClick={() => set({ social: site.social.filter((_, j) => j !== i) })}>
                Rimuovi
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="btn-secondary" onClick={() => set({ social: [...site.social, { kind: 'website', label: '', url: '' }] })}>
          Aggiungi link
        </button>
      </Panel>

      <Panel title="Numeri e competenze" description="I numeri compaiono in home; le competenze in home e in Chi sono.">
        <div className="space-y-3">
          {stats.map((s, i) => (
            <div key={i} className="grid gap-2 md:grid-cols-[8rem_1fr_auto]">
              <TextInput aria-label="Valore" placeholder="15+" value={s.value} onChange={(value) => setStats(stats.map((x, j) => (j === i ? { ...x, value } : x)))} />
              <TextInput aria-label="Etichetta" placeholder="Anni di esperienza" value={s.label} onChange={(label) => setStats(stats.map((x, j) => (j === i ? { ...x, label } : x)))} />
              <button type="button" className="btn-ghost" onClick={() => setStats(stats.filter((_, j) => j !== i))}>
                Rimuovi
              </button>
            </div>
          ))}
          <button type="button" className="btn-secondary" onClick={() => setStats([...stats, { label: '', value: '' }])}>
            Aggiungi numero
          </button>
        </div>
        <Field label="Competenze" hint="Separate da virgola.">
          <TextInput value={skills} onChange={setSkills} />
        </Field>
      </Panel>

      <div className="sticky bottom-4 z-10 flex items-center gap-4 rounded-card border border-[var(--line)] bg-[var(--surface)] p-3 shadow-[var(--shadow-md)]">
        <button type="button" className="btn-primary" disabled={saving} onClick={save}>
          {saving ? 'Salvataggio…' : 'Salva impostazioni'}
        </button>
        <div className="flex-1">{notice.view}</div>
      </div>
    </div>
  );
}
