/* eslint-disable @next/next/no-img-element -- avatar caricato dall'admin */
import Link from 'next/link';
import { getFeaturedProjects, getLocale, getPosts, getSite, getSiteStats, getSkills } from '@/lib/api';
import { dictionary } from '@/lib/i18n';
import { isVisible, siteUrl } from '@/lib/site';
import { SectionHeading } from '@/components/ui/section-heading';
import { ProjectCard } from '@/components/ui/project-card';
import { PostCard } from '@/components/ui/post-card';

export default async function HomePage() {
  const [site, locale, featured, posts, skills, stats] = await Promise.all([
    getSite(),
    getLocale(),
    getFeaturedProjects(),
    getPosts(),
    getSkills(),
    getSiteStats()
  ]);
  const t = dictionary(locale);
  const owner = site.owner;

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Person',
            name: owner?.name || site.name,
            jobTitle: owner?.role || undefined,
            url: siteUrl,
            sameAs: site.social?.filter((s) => s.url.startsWith('http')).map((s) => s.url)
          }).replace(/</g, '\\u003c')
        }}
      />

      <section className="container-shell py-16 md:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-8">
            {isVisible(site, 'contact') && (
              <p className="inline-flex items-center gap-2 rounded-full bg-[var(--tone-success-bg)] px-3 py-1.5 text-xs font-medium text-[var(--tone-success-fg)]">
                <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
                {t.home.available}
              </p>
            )}
            <div className="space-y-5">
              <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl md:text-6xl">{site.tagline}</h1>
              <p className="max-w-2xl text-lg leading-8 text-[var(--muted)]">{site.description}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {isVisible(site, 'projects') && (
                <Link href="/projects" className="btn-primary">
                  {t.home.viewProjects}
                </Link>
              )}
              {isVisible(site, 'contact') && (
                <Link href="/contact" className="btn-secondary">
                  {t.home.contactMe}
                </Link>
              )}
            </div>
            {stats.length > 0 && (
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {stats.map((stat) => (
                  <div key={stat.label} className="card p-4">
                    <dd className="text-2xl font-semibold tracking-tight">{stat.value}</dd>
                    <dt className="mt-1 text-xs text-[var(--muted)]">{stat.label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <aside className="card space-y-5 p-6">
            <div className="flex items-center gap-4">
              {owner?.avatarUrl ? (
                <img src={owner.avatarUrl} alt="" width={64} height={64} className="h-16 w-16 rounded-full object-cover" />
              ) : (
                <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-full bg-[var(--accent-soft)] text-xl font-semibold text-[var(--accent-text)]">
                  {(owner?.name || site.name).charAt(0)}
                </span>
              )}
              <div>
                <p className="text-lg font-semibold tracking-tight">{owner?.name || site.name}</p>
                {owner?.role && <p className="text-sm text-[var(--muted)]">{owner.role}</p>}
              </div>
            </div>
            {owner?.bio && <p className="text-sm leading-6 text-[var(--muted)]">{owner.bio}</p>}
            {skills.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">{t.home.skills}</p>
                <div className="flex flex-wrap gap-2">
                  {skills.slice(0, 10).map((skill) => (
                    <span key={skill} className="chip">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </section>

      {isVisible(site, 'projects') && featured.length > 0 && (
        <section className="container-shell py-10 md:py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow={t.home.featured} title={t.home.featuredTitle} />
            <Link href="/projects" className="text-sm font-medium text-[var(--link)] hover:underline">
              {t.home.viewAll}
            </Link>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featured.slice(0, 6).map((project) => (
              <ProjectCard key={project.slug} project={project} labels={t.projects} />
            ))}
          </div>
        </section>
      )}

      {isVisible(site, 'blog') && posts.length > 0 && (
        <section className="container-shell py-10 md:py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow={t.home.latest} title={t.home.latestTitle} />
            <Link href="/blog" className="text-sm font-medium text-[var(--link)] hover:underline">
              {t.home.viewAll}
            </Link>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.slice(0, 3).map((post) => (
              <PostCard key={post.slug} post={post} readLabel={t.blog.read} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
