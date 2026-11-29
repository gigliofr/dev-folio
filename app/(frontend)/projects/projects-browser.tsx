'use client';

import { useMemo, useState } from 'react';
import type { Project } from '@/lib/content';
import { format } from '@/lib/i18n';
import type { Dictionary } from '@/lib/i18n';
import { ProjectCard } from '@/components/ui/project-card';

type Props = { projects: Project[]; t: Dictionary['projects'] };

export function ProjectsBrowser({ projects, t }: Props) {
  const [query, setQuery] = useState('');
  const [tech, setTech] = useState('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const technologies = useMemo(() => {
    const count = new Map<string, number>();
    projects.forEach((p) => p.technologies.forEach((x) => count.set(x, (count.get(x) ?? 0) + 1)));
    return Array.from(count.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesQuery = !q || [p.title, p.descriptionShort, p.descriptionLong, p.year, p.slug, ...p.technologies].join(' ').toLowerCase().includes(q);
      const matchesTech = tech === 'all' || p.technologies.includes(tech);
      return matchesQuery && matchesTech && (!featuredOnly || p.featured);
    });
  }, [projects, query, tech, featuredOnly]);

  const pill = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
      active ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]'
    }`;

  return (
    <div className="space-y-6">
      <div className="card grid gap-4 p-5">
        <label className="block">
          <span className="label">{t.search}</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.searchPlaceholder} className="field" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={pill(tech === 'all' && !featuredOnly)} onClick={() => { setTech('all'); setFeaturedOnly(false); }}>
            {t.all}
          </button>
          <button type="button" className={pill(featuredOnly)} aria-pressed={featuredOnly} onClick={() => setFeaturedOnly((v) => !v)}>
            {t.featured}
          </button>
          {technologies.map((name) => (
            <button key={name} type="button" className={pill(tech === name)} aria-pressed={tech === name} onClick={() => setTech(tech === name ? 'all' : name)}>
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-[var(--muted)]" aria-live="polite">
        <span>{format(t.showing, { n: filtered.length, total: projects.length })}</span>
        {(query || tech !== 'all' || featuredOnly) && (
          <button type="button" onClick={() => { setQuery(''); setTech('all'); setFeaturedOnly(false); }} className="font-medium text-[var(--link)] hover:underline">
            {t.clear}
          </button>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {filtered.map((project) => (
          <ProjectCard key={project.slug} project={project} labels={t} />
        ))}
      </div>

      {filtered.length === 0 && <div className="card p-8 text-sm text-[var(--muted)]">{t.empty}</div>}
    </div>
  );
}
