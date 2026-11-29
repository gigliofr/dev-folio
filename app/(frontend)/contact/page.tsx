import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getSite } from '@/lib/api';
import { dictionary } from '@/lib/i18n';
import { isVisible } from '@/lib/site';
import { ContactForm } from './contact-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = dictionary(await getLocale());
  return { title: t.contact.eyebrow, description: t.contact.intro };
}

export default async function ContactPage() {
  const [site, locale] = await Promise.all([getSite(), getLocale()]);
  if (!isVisible(site, 'contact')) notFound();
  const t = dictionary(locale).contact;

  return (
    <section className="container-shell py-16 md:py-20">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <p className="eyebrow">{t.eyebrow}</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">{t.title}</h1>
          <p className="text-lg leading-8 text-[var(--muted)]">{t.intro}</p>
          {site.social?.length > 0 && (
            <ul className="flex flex-wrap gap-2 pt-2">
              {site.social.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target={s.url.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer me" className="chip-neutral hover:text-[var(--text)]">
                    {s.label || s.kind}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ContactForm t={t} />
      </div>
    </section>
  );
}
