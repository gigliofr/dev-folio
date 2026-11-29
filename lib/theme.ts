import type { CSSProperties } from 'react';
import type { Site } from './site';

// Font self-hosted (@fontsource, importati in app/layout.tsx): nessuna richiesta a servizi esterni.
const stacks: Record<string, string> = {
  Inter: "'Inter Variable', Inter",
  Manrope: "'Manrope Variable', Manrope",
  'IBM Plex Sans': "'IBM Plex Sans'",
  'Source Serif 4': "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif",
  Fraunces: "'Fraunces Variable', Fraunces, Georgia, serif",
  'JetBrains Mono': "'JetBrains Mono Variable', ui-monospace, monospace"
};

const system = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

export function fontStack(name: string) {
  return `${stacks[name] ?? stacks.Inter}, ${system}`;
}

const hex = /^#[0-9a-f]{6}$/i;

/** Variabili CSS del tema white-label da applicare a <html>. */
export function themeStyle(site: Site): CSSProperties {
  const accent = hex.test(site.theme?.accent ?? '') ? site.theme.accent : '#0063c7';
  return {
    ['--accent' as string]: accent,
    ['--font-sans' as string]: fontStack(site.theme?.fontSans),
    ['--font-display' as string]: fontStack(site.theme?.fontDisplay || site.theme?.fontSans)
  };
}

/**
 * Script eseguito prima del rendering: applica la preferenza salvata dall'utente
 * o, in mancanza, la modalità predefinita del sito (evita il lampo di tema sbagliato).
 */
export function themeInitScript(defaultMode: string) {
  const mode = JSON.stringify(['light', 'dark', 'system'].includes(defaultMode) ? defaultMode : 'system');
  return `(()=>{try{var s=localStorage.getItem('devfolio-theme');var d=${mode};var m=s==='light'||s==='dark'?s:d==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):d;document.documentElement.dataset.theme=m;}catch(e){}})();`;
}
