/* eslint-disable @next/next/no-img-element -- il logo può essere un SVG/PNG caricato o esterno */
import type { Site } from '@/lib/site';

export function BrandMark({ site, size = 36 }: { site: Site; size?: number }) {
  if (site.logoUrl) {
    return <img src={site.logoUrl} alt="" width={size} height={size} className="rounded-control object-contain" />;
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="grid place-items-center rounded-control bg-[var(--accent)] text-sm font-bold text-[var(--on-accent)]"
    >
      {site.name.trim().charAt(0).toUpperCase() || 'D'}
    </span>
  );
}
