import type { Locale } from './site';

// Testi dell'interfaccia. I contenuti (progetti, articoli, bio) sono tradotti
// dall'admin e arrivano già localizzati dall'API con ?lang=.
const it = {
  nav: { home: 'Home', projects: 'Progetti', blog: 'Blog', about: 'Chi sono', contact: 'Contatti' },
  header: { cta: 'Scrivimi', menu: 'Menu', language: 'Lingua', switchTo: 'Passa a' },
  theme: { toDark: 'Tema scuro', toLight: 'Tema chiaro', label: 'Cambia tema' },
  home: {
    available: 'Disponibile per nuovi progetti',
    viewProjects: 'Vedi i progetti',
    contactMe: 'Contattami',
    featured: 'Progetti in evidenza',
    featuredTitle: 'Una selezione del lavoro recente',
    latest: 'Dal blog',
    latestTitle: 'Articoli e note tecniche',
    skills: 'Competenze',
    viewAll: 'Vedi tutti'
  },
  projects: {
    eyebrow: 'Progetti',
    title: 'Progetti',
    description: 'Lavori, prodotti e esperimenti: cerca per nome, tecnologia o anno.',
    search: 'Cerca',
    searchPlaceholder: 'Cerca progetti, tecnologie o anni',
    all: 'Tutti',
    featured: 'In evidenza',
    showing: '{n} di {total} progetti',
    clear: 'Azzera filtri',
    empty: 'Nessun progetto corrisponde ai filtri.',
    details: 'Dettagli',
    live: 'Demo',
    source: 'Codice sorgente',
    snapshot: 'In breve',
    year: 'Anno',
    stack: 'Tecnologie'
  },
  blog: {
    eyebrow: 'Blog',
    title: 'Articoli',
    description: 'Appunti di architettura, sviluppo e processo.',
    searchPlaceholder: 'Cerca articoli',
    all: 'Tutti',
    empty: 'Nessun articolo corrisponde ai filtri.',
    read: 'Leggi',
    info: 'Informazioni',
    published: 'Pubblicato',
    readTime: 'Lettura',
    category: 'Categoria'
  },
  about: {
    eyebrow: 'Chi sono',
    skills: 'Competenze',
    cv: 'Scarica il CV',
    location: 'Sede',
    contact: 'Contatti'
  },
  contact: {
    eyebrow: 'Contatti',
    title: 'Parliamo del tuo progetto',
    intro: 'Scrivimi due righe: rispondo di solito entro un paio di giorni lavorativi.',
    name: 'Nome',
    email: 'Email',
    message: 'Messaggio',
    namePlaceholder: 'Il tuo nome',
    emailPlaceholder: 'nome@esempio.it',
    messagePlaceholder: 'Di cosa vuoi parlare?',
    send: 'Invia messaggio',
    sending: 'Invio…',
    ok: 'Grazie! Messaggio ricevuto.',
    error: 'Invio non riuscito, riprova più tardi.',
    rateLimited: 'Hai già inviato diversi messaggi: riprova più tardi.',
    invalid: 'Controlla nome, email e messaggio.'
  },
  footer: { explore: 'Esplora', social: 'Social', rights: 'Tutti i diritti riservati.' },
  notFound: { title: 'Pagina non trovata', text: 'La pagina che cerchi non esiste o è stata spostata.', back: 'Torna alla home' }
};

type Dict = typeof it;

/** Sostituisce {chiave} nei testi del dizionario (serializzabili verso i componenti client). */
export function format(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

const en: Dict = {
  nav: { home: 'Home', projects: 'Projects', blog: 'Blog', about: 'About', contact: 'Contact' },
  header: { cta: 'Get in touch', menu: 'Menu', language: 'Language', switchTo: 'Switch to' },
  theme: { toDark: 'Dark theme', toLight: 'Light theme', label: 'Toggle theme' },
  home: {
    available: 'Available for new projects',
    viewProjects: 'View projects',
    contactMe: 'Contact me',
    featured: 'Featured work',
    featuredTitle: 'A selection of recent work',
    latest: 'From the blog',
    latestTitle: 'Articles and technical notes',
    skills: 'Skills',
    viewAll: 'View all'
  },
  projects: {
    eyebrow: 'Projects',
    title: 'Projects',
    description: 'Work, products and experiments: search by name, technology or year.',
    search: 'Search',
    searchPlaceholder: 'Search projects, technologies, or years',
    all: 'All',
    featured: 'Featured',
    showing: '{n} of {total} projects',
    clear: 'Clear filters',
    empty: 'No projects match the current filters.',
    details: 'Details',
    live: 'Live demo',
    source: 'Source code',
    snapshot: 'At a glance',
    year: 'Year',
    stack: 'Stack'
  },
  blog: {
    eyebrow: 'Blog',
    title: 'Articles',
    description: 'Notes on architecture, development and process.',
    searchPlaceholder: 'Search articles',
    all: 'All',
    empty: 'No articles match the current filters.',
    read: 'Read article',
    info: 'Article info',
    published: 'Published',
    readTime: 'Read time',
    category: 'Category'
  },
  about: {
    eyebrow: 'About',
    skills: 'Skills',
    cv: 'Download CV',
    location: 'Based in',
    contact: 'Contact'
  },
  contact: {
    eyebrow: 'Contact',
    title: "Let's talk about your project",
    intro: 'Drop me a few lines: I usually reply within a couple of working days.',
    name: 'Name',
    email: 'Email',
    message: 'Message',
    namePlaceholder: 'Your name',
    emailPlaceholder: 'you@example.com',
    messagePlaceholder: 'What would you like to talk about?',
    send: 'Send message',
    sending: 'Sending…',
    ok: 'Thank you! We received your message.',
    error: 'Failed to send message. Please try again later.',
    rateLimited: 'You have sent several messages already: please try again later.',
    invalid: 'Please check name, email and message.'
  },
  footer: { explore: 'Explore', social: 'Social', rights: 'All rights reserved.' },
  notFound: { title: 'Page not found', text: 'The page you are looking for does not exist or has moved.', back: 'Back to home' }
};

const dictionaries: Record<Locale, Dict> = { it, en };

export type Dictionary = Dict;

export function dictionary(locale: Locale): Dict {
  return dictionaries[locale] ?? it;
}

export const LOCALE_COOKIE = 'devfolio_lang';
export const LOCALE_NAMES: Record<Locale, string> = { it: 'Italiano', en: 'English' };
