import Link from 'next/link';
import { BrandMark } from '@/components/ui/brand-mark';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import type { Dictionary } from '@/lib/i18n';
import { navItems } from '@/lib/nav';
import { isVisible } from '@/lib/site';
import type { Locale, Site } from '@/lib/site';

export function SiteHeader({ site, locale, t }: { site: Site; locale: Locale; t: Dictionary }) {
  const items = navItems(site, t);
  const enabled = (site.locales?.enabled ?? ['it', 'en']) as Locale[];

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-xl">
      <div className="container-shell flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex min-w-0 items-center gap-3 font-semibold tracking-tight">
          <BrandMark site={site} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate">{site.name}</span>
            <span className="hidden truncate text-xs font-normal text-[var(--muted)] sm:block">{site.tagline}</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-control px-3 py-2 text-sm font-medium text-[var(--muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--text)]">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LocaleSwitcher locale={locale} enabled={enabled} label={t.header.language} />
          <ThemeToggle labels={t.theme} />
          {isVisible(site, 'contact') && (
            <Link href="/contact" className="btn-primary hidden px-4 py-2 md:inline-flex">
              {t.header.cta}
            </Link>
          )}
          <details className="relative md:hidden">
            <summary className="btn-ghost h-9 cursor-pointer list-none px-3" aria-label={t.header.menu}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </summary>
            <nav className="card absolute right-0 mt-2 flex w-48 flex-col p-2 shadow-[var(--shadow-md)]" aria-label="Mobile navigation">
              {items.map((item) => (
                <Link key={item.href} href={item.href} className="rounded-control px-3 py-2 text-sm hover:bg-[var(--surface-muted)]">
                  {item.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
