import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getProjects, getSite } from '@/lib/api';
import { dictionary } from '@/lib/i18n';
import { isVisible } from '@/lib/site';
import { SectionHeading } from '@/components/ui/section-heading';
import { ProjectsBrowser } from './projects-browser';

export async function generateMetadata(): Promise<Metadata> {
  const t = dictionary(await getLocale());
  return { title: t.projects.title, description: t.projects.description };
}

export default async function ProjectsPage() {
  const [site, locale, projects] = await Promise.all([getSite(), getLocale(), getProjects()]);
  if (!isVisible(site, 'projects')) notFound();
  const t = dictionary(locale);

  return (
    <section className="container-shell py-16 md:py-20">
      <SectionHeading as="h1" eyebrow={t.projects.eyebrow} title={t.projects.title} description={t.projects.description} />
      <div className="mt-10">
        <ProjectsBrowser projects={projects} t={t.projects} />
      </div>
    </section>
  );
}
