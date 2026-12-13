import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getLocale, getPostBySlug, getSite } from '@/lib/api';
import { dictionary } from '@/lib/i18n';
import { isVisible } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return {};
  return { title: post.title, description: post.excerpt, openGraph: { type: 'article' } };
}

export default async function PostPage({ params }: Props) {
  const [site, locale, post] = await Promise.all([getSite(), getLocale(), getPostBySlug((await params).slug)]);
  if (!post || !isVisible(site, 'blog')) notFound();
  const t = dictionary(locale).blog;

  return (
    <section className="container-shell py-16 md:py-20">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(240px,0.7fr)]">
        <article className="max-w-3xl">
          <p className="eyebrow">{post.category}</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-balance md:text-5xl">{post.title}</h1>
          <p className="mt-6 text-lg leading-8 text-[var(--muted)]">{post.excerpt}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <span key={tag} className="chip-neutral">
                {tag}
              </span>
            ))}
          </div>
          <div className="mt-4 space-y-10">
            {post.sections?.map((section, i) => (
              <section key={`${section.heading}-${i}`} className="mt-10 space-y-4">
                <h2 className="text-2xl font-semibold tracking-tight">{section.heading}</h2>
                {section.paragraphs.map((p, j) => (
                  <p key={j} className="text-base leading-8 text-[var(--text)]/90">
                    {p}
                  </p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="list-disc space-y-2 pl-6 leading-7 marker:text-[var(--accent)]">
                    {section.bullets.map((b, j) => (
                      <li key={j}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">{t.info}</p>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                [t.published, post.publishedAt],
                [t.readTime, post.readTime],
                [t.category, post.category]
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4">
                  <dt className="text-[var(--muted)]">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>
      </div>
    </section>
  );
}
