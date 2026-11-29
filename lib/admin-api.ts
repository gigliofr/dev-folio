'use client';

import type { Post, Project, Stat } from './content';
import type { Site } from './site';

// Client del pannello admin. L'access token (15 minuti) vive solo in memoria;
// il refresh token è in un cookie HttpOnly che JavaScript non può leggere.
// Le chiamate passano dal proxy di Next (/api/v1/*), quindi stessa origine.

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function readError(res: Response) {
  try {
    const body = await res.json();
    return new ApiError(res.status, body?.error ?? res.statusText);
  } catch {
    return new ApiError(res.status, res.statusText);
  }
}

/** Rinnova l'access token con il cookie di refresh (una sola richiesta alla volta). */
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/v1/admin/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(async (res) => {
      if (!res.ok) {
        accessToken = null;
        return false;
      }
      accessToken = (await res.json()).token;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Dopo una modifica chiede a Next di aggiornare subito le pagine pubbliche. */
function revalidate() {
  if (!accessToken) return;
  void fetch('/api/revalidate', { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => undefined);
}

async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const res = await fetch(path, { ...init, headers, credentials: 'same-origin', cache: 'no-store' });
  if (res.status === 401 && retry && (await refreshSession())) {
    return api<T>(path, init, false);
  }
  if (!res.ok) throw await readError(res);
  if (init.method && init.method !== 'GET' && path !== '/api/v1/upload') revalidate();
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const json = (body: unknown) => JSON.stringify(body);

export type Me = { subject: string; name: string; method: string };
export type Providers = { password: boolean; providers: string[] };
export type Contact = { name: string; email: string; message: string; createdAt?: string };

export const adminApi = {
  async login(username: string, password: string) {
    const res = await fetch('/api/v1/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json({ username, password }) });
    if (!res.ok) throw await readError(res);
    accessToken = (await res.json()).token;
  },
  async logout() {
    accessToken = null;
    await fetch('/api/v1/admin/logout', { method: 'POST' }).catch(() => undefined);
  },
  providers: () => api<Providers>('/api/v1/admin/providers'),
  me: () => api<Me>('/api/v1/admin/me'),

  site: () => api<Site>('/api/v1/site'),
  saveSite: (site: Site) => api<Site>('/api/v1/site', { method: 'PUT', body: json(site) }),
  stats: () => api<Stat[]>('/api/v1/stats'),
  saveStats: (stats: Stat[]) => api<Stat[]>('/api/v1/stats', { method: 'PUT', body: json(stats) }),
  skills: () => api<string[]>('/api/v1/skills'),
  saveSkills: (skills: string[]) => api<string[]>('/api/v1/skills', { method: 'PUT', body: json(skills) }),

  projects: () => api<Project[]>('/api/v1/projects'),
  createProject: (p: Project) => api<Project>('/api/v1/projects', { method: 'POST', body: json(p) }),
  updateProject: (slug: string, p: Project) => api<Project>(`/api/v1/projects/${encodeURIComponent(slug)}`, { method: 'PUT', body: json(p) }),
  deleteProject: (slug: string) => api<void>(`/api/v1/projects/${encodeURIComponent(slug)}`, { method: 'DELETE' }),

  posts: () => api<Post[]>('/api/v1/posts'),
  createPost: (p: Post) => api<Post>('/api/v1/posts', { method: 'POST', body: json(p) }),
  updatePost: (slug: string, p: Post) => api<Post>(`/api/v1/posts/${encodeURIComponent(slug)}`, { method: 'PUT', body: json(p) }),
  deletePost: (slug: string) => api<void>(`/api/v1/posts/${encodeURIComponent(slug)}`, { method: 'DELETE' }),

  contacts: async () => (await api<{ submissions: Contact[] | null }>('/api/v1/contact')).submissions ?? [],

  upload(file: File) {
    const form = new FormData();
    form.append('file', file);
    return api<{ url: string; contentType: string }>('/api/v1/upload', { method: 'POST', body: form });
  },
  importGitHub: (username: string, includeForks: boolean) =>
    api<{ created: string[]; skipped: number }>('/api/v1/admin/import/github', { method: 'POST', body: json({ username, includeForks }) })
};

/** Invio del form contatti (pubblico). Restituisce lo status HTTP, 0 se la rete non risponde. */
export async function submitContact(data: { name: string; email: string; message: string; website?: string }) {
  try {
    const res = await fetch('/api/v1/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json(data) });
    return res.status;
  } catch {
    return 0;
  }
}
