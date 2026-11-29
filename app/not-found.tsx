import Link from 'next/link';
import { getLocale } from '@/lib/api';
import { dictionary } from '@/lib/i18n';

export default async function NotFoundPage() {
  const t = dictionary(await getLocale()).notFound;
  return (
    <section className="container-shell py-20 md:py-28">
      <div className="max-w-xl space-y-4">
        <p className="eyebrow">404</p>
        <h1 className="text-4xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-base leading-7 text-[var(--muted)]">{t.text}</p>
        <Link href="/" className="btn-secondary">
          {t.back}
        </Link>
      </div>
    </section>
  );
}
