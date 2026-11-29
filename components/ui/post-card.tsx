import Link from 'next/link';
import type { Post } from '@/lib/content';

export function PostCard({ post, readLabel }: { post: Post; readLabel: string }) {
  return (
    <article className="card card-hover flex flex-col p-6">
      <div className="flex items-center justify-between gap-3 text-xs font-medium uppercase tracking-[0.16em] text-[var(--muted)]">
        <span>{post.category}</span>
        <span>{post.readTime}</span>
      </div>
      <h3 className="mt-4 text-xl font-semibold tracking-tight">{post.title}</h3>
      <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{post.excerpt}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {post.tags.map((tag) => (
          <span key={tag} className="chip-neutral">
            {tag}
          </span>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between pt-6 text-sm text-[var(--muted)]">
        <span>{post.publishedAt}</span>
        <Link href={`/blog/${post.slug}`} className="font-medium text-[var(--link)] hover:underline">
          {readLabel} <span className="sr-only">: {post.title}</span>
        </Link>
      </div>
    </article>
  );
}
