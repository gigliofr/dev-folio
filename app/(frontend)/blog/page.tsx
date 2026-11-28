import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getPosts, getSite } from '@/lib/api';
import { dictionary } from '@/lib/i18n';
import { isVisible } from '@/lib/site';
import { SectionHeading } from '@/components/ui/section-heading';
import { BlogBrowser } from './blog-browser';

export async function generateMetadata(): Promise<Metadata> {
  const t = dictionary(await getLocale());
  return { title: t.blog.title, description: t.blog.description };
}

export default async function BlogPage() {
  const [site, locale, posts] = await Promise.all([getSite(), getLocale(), getPosts()]);
  if (!isVisible(site, 'blog')) notFound();
  const t = dictionary(locale);

  return (
    <section className="container-shell py-16 md:py-20">
      <SectionHeading as="h1" eyebrow={t.blog.eyebrow} title={t.blog.title} description={t.blog.description} />
      <div className="mt-10">
        <BlogBrowser posts={posts} t={t.blog} searchLabel={t.projects.search} />
      </div>
    </section>
  );
}
