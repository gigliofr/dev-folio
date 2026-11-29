'use client';

import { useMemo, useState } from 'react';
import type { Post } from '@/lib/content';
import type { Dictionary } from '@/lib/i18n';
import { PostCard } from '@/components/ui/post-card';

export function BlogBrowser({ posts, t, searchLabel }: { posts: Post[]; t: Dictionary['blog']; searchLabel: string }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const categories = useMemo(() => ['all', ...Array.from(new Set(posts.map((p) => p.category)))], [posts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter(
      (p) =>
        (category === 'all' || p.category === category) &&
        (!q || [p.title, p.excerpt, p.category, p.publishedAt, ...p.tags].join(' ').toLowerCase().includes(q))
    );
  }, [posts, query, category]);

  return (
    <div className="space-y-6">
      <div className="card grid gap-4 p-5">
        <label className="block">
          <span className="label">{searchLabel}</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.searchPlaceholder} className="field" />
        </label>
        <div className="flex flex-wrap gap-2">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                category === item ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {item === 'all' ? t.all : item}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((post) => (
          <PostCard key={post.slug} post={post} readLabel={t.read} />
        ))}
      </div>
      {filtered.length === 0 && <div className="card p-8 text-sm text-[var(--muted)]">{t.empty}</div>}
    </div>
  );
}
