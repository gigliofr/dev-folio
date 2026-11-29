import type { MetadataRoute } from 'next';
import { getBaseSite, getPosts, getProjects } from '@/lib/api';
import { isVisible, siteUrl } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getBaseSite();
  const routes = ['/'];
  if (isVisible(site, 'projects')) routes.push('/projects', ...(await getProjects()).map((p) => `/projects/${p.slug}`));
  if (isVisible(site, 'blog')) routes.push('/blog', ...(await getPosts()).map((p) => `/blog/${p.slug}`));
  if (isVisible(site, 'about')) routes.push('/about');
  if (isVisible(site, 'contact')) routes.push('/contact');
  return routes.map((path) => ({ url: `${siteUrl}${path}`, lastModified: new Date() }));
}
