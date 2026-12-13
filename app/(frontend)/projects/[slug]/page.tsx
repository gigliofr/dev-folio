/* eslint-disable @next/next/no-img-element -- immagini da upload o domini scelti dal proprietario del sito */
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getLocale, getProjectBySlug, getSite } from '@/lib/api';
import { dictionary } from '@/lib/i18n';
import { isVisible } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return {};
  return { title: project.title, description: project.descriptionShort, openGraph: { images: project.image ? [project.image] : undefined } };
}

export default async function ProjectPage({ params }: Props) {
  const [site, locale, project] = await Promise.all([getSite(), getLocale(), getProjectBySlug((await params).slug)]);
  if (!project || !isVisible(site, 'projects')) notFound();
  const t = dictionary(locale).projects;

  return (
    <section className="container-shell py-16 md:py-20">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)]">
        <article className="max-w-3xl space-y-6">
          <p className="eyebrow">{project.year}</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">{project.title}</h1>
          <p className="whitespace-pre-line text-lg leading-8 text-[var(--muted)]">{project.descriptionLong || project.descriptionShort}</p>

          {project.image && (
            <div className="card overflow-hidden">
              <img src={project.image} alt="" className="max-h-[28rem] w-full object-cover" />
            </div>
          )}

          {(project.liveUrl || project.githubUrl) && (
            <div className="flex flex-wrap gap-3">
              {project.liveUrl && (
                <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
                  {t.live}
                </a>
              )}
              {project.githubUrl && (
                <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                  {t.source}
                </a>
              )}
            </div>
          )}
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">{t.snapshot}</p>
            <dl className="mt-4 space-y-4 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">{t.year}</dt>
                <dd className="font-medium">{project.year}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">{t.stack}</dt>
                <dd className="mt-2 flex flex-wrap gap-2">
                  {project.technologies.map((tech) => (
                    <span key={tech} className="chip">
                      {tech}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </section>
  );
}
