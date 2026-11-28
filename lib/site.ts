// Impostazioni white-label del sito: rispecchiano domain.Site del backend.
// fallbackSite è usato solo se l'API non risponde.

export type Locale = 'it' | 'en';
export const LOCALES: Locale[] = ['it', 'en'];

export type SocialLink = { kind: string; label: string; url: string };

export type SiteText = { tagline?: string; description?: string; role?: string; bio?: string; cvUrl?: string };

export type Theme = {
  accent: string;
  fontSans: string;
  fontDisplay: string;
  radius: 'sm' | 'md' | 'lg';
  defaultMode: 'system' | 'light' | 'dark';
};

export type Site = {
  name: string;
  tagline: string;
  description: string;
  accent: string;
  logoUrl?: string;
  cvUrl?: string;
  owner: { name: string; role: string; bio: string; location: string; email: string; avatarUrl?: string };
  theme: Theme;
  social: SocialLink[];
  hiddenSections: string[];
  locales: { default: Locale; enabled: Locale[] };
  translations?: Record<string, SiteText>;
};

export const FONTS = ['Inter', 'Manrope', 'IBM Plex Sans', 'Source Serif 4', 'Fraunces', 'JetBrains Mono'] as const;
export const SECTIONS = ['about', 'projects', 'blog', 'contact'] as const;
export type Section = (typeof SECTIONS)[number];

export const siteUrl = (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const fallbackSite: Site = {
  name: 'DevFolio',
  tagline: 'Portfolio per sviluppatori',
  description: 'Portfolio digitale personalizzabile per sviluppatori, con base modulare e pronta per il white-label.',
  accent: '#0063c7',
  owner: { name: 'Nome Cognome', role: 'Software engineer', bio: '', location: '', email: '' },
  theme: { accent: '#0063c7', fontSans: 'Inter', fontDisplay: 'Inter', radius: 'md', defaultMode: 'system' },
  social: [],
  hiddenSections: [],
  locales: { default: 'it', enabled: ['it', 'en'] }
};

export function isVisible(site: Site, section: Section) {
  return !site.hiddenSections?.includes(section);
}
