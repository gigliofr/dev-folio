import type { Dictionary } from './i18n';
import { isVisible } from './site';
import type { Section, Site } from './site';

export function navItems(site: Site, t: Dictionary) {
  const items: { href: string; label: string; section?: Section }[] = [
    { href: '/', label: t.nav.home },
    { href: '/projects', label: t.nav.projects, section: 'projects' },
    { href: '/blog', label: t.nav.blog, section: 'blog' },
    { href: '/about', label: t.nav.about, section: 'about' },
    { href: '/contact', label: t.nav.contact, section: 'contact' }
  ];
  return items.filter((i) => !i.section || isVisible(site, i.section));
}
