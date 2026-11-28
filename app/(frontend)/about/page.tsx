/* eslint-disable @next/next/no-img-element -- avatar caricato dall'admin */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getLocale, getSite, getSkills } from '@/lib/api';
import { dictionary } from '@/lib/i18n';
import { isVisible } from '@/lib/site';

export async function generateMetadata(): Promise<Metadata> {
  const [site, locale] = await Promise.all([getSite(), getLocale()]);
  return { title: dictionary(locale).about.eyebrow, description: site.owner?.bio || site.description };
}

export default async function AboutPage() {
  const [site, locale, skills] = await Promise.all([getSite(), getLocale(), getSkills()]);
  if (!isVisible(site, 'about')) notFound();
  const t = dictionary(locale);
  const owner = site.owner;

  return (
    <section className="container-shell py-16 md:py-20">
      <div className="grid gap-10 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-6">
          <p className="eyebrow">{t.about.eyebrow}</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">{owner?.name || site.name}</h1>
          {owner?.role && <p className="text-xl text-[var(--muted)]">{owner.role}</p>}
          <p className="whitespace-pre-line text-lg leading-8">{owner?.bio || site.description}</p>
          <div className="flex flex-wrap gap-3">
            {site.cvUrl && (
              <a href={site.cvUrl} className="btn-primary" target="_blank" rel="noopener noreferrer">
                {t.about.cv}
              </a>
            )}
            {isVisible(site, 'contact') && (
              <Link href="/contact" className="btn-secondary">
                {t.about.contact}
              </Link>
            )}
          </div>
        </div>

        <aside className="card space-y-6 p-6">
          {owner?.avatarUrl && <img src={owner.avatarUrl} alt={owner.name} className="aspect-square w-full rounded-card object-cover" />}
          {owner?.location && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">{t.about.location}</p>
              <p className="mt-1 font-medium">{owner.location}</p>
            </div>
          )}
          {skills.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">{t.about.skills}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {skills.map((skill) => (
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
  );
}
