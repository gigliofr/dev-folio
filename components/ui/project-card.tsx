/* eslint-disable @next/next/no-img-element -- immagini da upload o domini scelti dal proprietario del sito */
import Link from 'next/link';
import type { Project } from '@/lib/content';

type ProjectCardProps = {
  project: Project;
  labels: { details: string; live: string };
};

export function ProjectCard({ project, labels }: ProjectCardProps) {
  return (
    <article className="card card-hover flex flex-col overflow-hidden">
      <div className="relative aspect-[16/10] bg-[var(--surface-muted)]">
        {project.image ? (
          <img src={project.image} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div aria-hidden="true" className="grid h-full place-items-center bg-[var(--accent-soft)] text-5xl font-semibold text-[var(--accent-text)]">
            {project.title.charAt(0)}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-4 p-6">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--muted)]">{project.year}</p>
        <div className="space-y-2">
          <h3 className="text-xl font-semibold tracking-tight">{project.title}</h3>
          <p className="text-sm leading-6 text-[var(--muted)]">{project.descriptionShort}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {project.technologies.slice(0, 6).map((tech) => (
            <span key={tech} className="chip">
              {tech}
            </span>
          ))}
        </div>
        <div className="mt-auto flex items-center gap-4 pt-2 text-sm font-medium">
          <Link href={`/projects/${project.slug}`} className="text-[var(--link)] hover:underline">
            {labels.details} <span className="sr-only">: {project.title}</span>
          </Link>
          {project.liveUrl ? (
            <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--muted)] hover:text-[var(--text)]">
              {labels.live}
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
