import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { posts as fallbackPosts, projects as fallbackProjects, skills as fallbackSkills, stats as fallbackStats } from './content';
import type { Post, Project, Stat } from './content';
import { fallbackSite, LOCALES } from './site';
import type { Locale, Site } from './site';
import { LOCALE_COOKIE } from './i18n';

// Lettura dei contenuti lato server. DEVFOLIO_API_URL è l'indirizzo interno dell'API Go
// (es. http://api:8080 in docker-compose); se manca o non risponde si usano i contenuti di riserva.
const apiBase = process.env.DEVFOLIO_API_URL?.replace(/\/$/, '');

async function get<T>(path: string, fallback: T): Promise<T> {
  if (!apiBase) return fallback;
  try {
    const res = await fetch(`${apiBase}${path}`, { next: { revalidate: 30, tags: ['content'] } });
    if (res.status === 404) return fallback;
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

/** Impostazioni del sito nella lingua predefinita (servono anche a scegliere la lingua). */
export const getBaseSite = cache(() => get<Site>('/api/v1/site', fallbackSite));

/** Lingua della richiesta: cookie scelto dall'utente, poi Accept-Language, poi default del sito. */
export const getLocale = cache(async (): Promise<Locale> => {
  const site = await getBaseSite();
  const enabled = (site.locales?.enabled?.length ? site.locales.enabled : LOCALES) as Locale[];
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value as Locale | undefined;
  if (fromCookie && enabled.includes(fromCookie)) return fromCookie;
  const accept = (await headers()).get('accept-language') ?? '';
  for (const part of accept.split(',')) {
    const code = part.trim().slice(0, 2).toLowerCase() as Locale;
    if (enabled.includes(code)) return code;
  }
  return (site.locales?.default as Locale) ?? 'it';
});

export const getSite = cache(async () => get<Site>(`/api/v1/site?lang=${await getLocale()}`, fallbackSite));

export async function getProjects() {
  return get<Project[]>(`/api/v1/projects?lang=${await getLocale()}`, fallbackProjects.filter((p) => p.status === 'published'));
}

export async function getFeaturedProjects() {
  return get<Project[]>(
    `/api/v1/projects?featured=true&lang=${await getLocale()}`,
    fallbackProjects.filter((p) => p.featured && p.status === 'published')
  );
}

export async function getProjectBySlug(slug: string) {
  return get<Project | null>(
    `/api/v1/projects/${encodeURIComponent(slug)}?lang=${await getLocale()}`,
    apiBase ? null : fallbackProjects.find((p) => p.slug === slug && p.status === 'published') ?? null
  );
}

export async function getPosts() {
  return get<Post[]>(`/api/v1/posts?lang=${await getLocale()}`, fallbackPosts);
}

export async function getPostBySlug(slug: string) {
  return get<Post | null>(
    `/api/v1/posts/${encodeURIComponent(slug)}?lang=${await getLocale()}`,
    apiBase ? null : fallbackPosts.find((p) => p.slug === slug) ?? null
  );
}

export function getSiteStats() {
  return get<Stat[]>('/api/v1/stats', fallbackStats);
}

export function getSkills() {
  return get<string[]>('/api/v1/skills', fallbackSkills);
}
