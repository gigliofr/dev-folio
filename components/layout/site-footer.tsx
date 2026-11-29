import Link from 'next/link';
import type { Dictionary } from '@/lib/i18n';
import { navItems } from '@/lib/nav';
import type { Site } from '@/lib/site';

export function SiteFooter({ site, t }: { site: Site; t: Dictionary }) {
  const year = new Date().getFullYear();
  const owner = site.owner?.name || site.name;

  return (
    <footer className="mt-24 border-t border-[var(--line)] bg-[var(--surface)]">
      <div className="container-shell grid gap-10 py-12 md:grid-cols-[1.6fr_1fr_1fr]">
        <div className="space-y-3">
          <p className="text-base font-semibold">{site.name}</p>
          <p className="max-w-md text-sm leading-6 text-[var(--muted)]">{site.description}</p>
        </div>

        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">{t.footer.explore}</p>
          <ul className="space-y-2 text-sm">
            {navItems(site, t).map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="text-[var(--muted)] transition hover:text-[var(--text)]">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {site.social?.length > 0 && (
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">{t.footer.social}</p>
            <ul className="space-y-2 text-sm">
              {site.social.map((link) => (
                <li key={link.url}>
                  <a href={link.url} target={link.url.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer me" className="text-[var(--muted)] transition hover:text-[var(--text)]">
                    {link.label || link.kind}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t border-[var(--line)]">
        <p className="container-shell py-5 text-xs text-[var(--muted)]">
          © {year} {owner}. {t.footer.rights}
        </p>
      </div>
    </footer>
  );
}
