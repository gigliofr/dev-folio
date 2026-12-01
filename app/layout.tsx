import type { Metadata } from 'next';
import Script from 'next/script';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource-variable/source-serif-4';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { getLocale, getSite } from '@/lib/api';
import { dictionary } from '@/lib/i18n';
import { siteUrl } from '@/lib/site';
import { themeInitScript, themeStyle } from '@/lib/theme';

export async function generateMetadata(): Promise<Metadata> {
  const [site, locale] = await Promise.all([getSite(), getLocale()]);
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${site.name} | ${site.tagline}`, template: `%s | ${site.name}` },
    description: site.description,
    openGraph: { title: site.name, description: site.description, url: siteUrl, siteName: site.name, type: 'website', locale },
    twitter: { card: 'summary_large_image', title: site.name, description: site.description },
    icons: {
      icon: site.logoUrl || '/icon.svg',
      apple: site.logoUrl || '/icon.svg'
    }
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [site, locale] = await Promise.all([getSite(), getLocale()]);
  const t = dictionary(locale);

  return (
    <html lang={locale} data-radius={site.theme?.radius ?? 'md'} style={themeStyle(site)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript(site.theme?.defaultMode ?? 'system') }} />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider defaultMode={site.theme?.defaultMode ?? 'system'}>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-control focus:bg-[var(--surface)] focus:px-4 focus:py-2">
            Skip to content
          </a>
          <div className="flex min-h-screen flex-col">
            <SiteHeader site={site} locale={locale} t={t} />
            <main id="main" className="flex-1">
              {children}
            </main>
            <SiteFooter site={site} t={t} />
          </div>
        </ThemeProvider>
        <Script src="https://edge.geniuscrafters.it/m.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
