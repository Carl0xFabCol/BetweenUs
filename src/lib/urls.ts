/**
 * Prefix an internal absolute path with Astro's configured BASE_URL
 * so links work identically on localhost (`/`) and GitHub Pages (`/repo-name/`).
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  if (!path || path === '/') {
    return normalizedBase;
  }
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${normalizedBase}${cleanPath}`;
}

export function entryHref(lang: 'es' | 'en', slug: string): string {
  return lang === 'es'
    ? withBase(`entradas/${slug}/`)
    : withBase(`en/entries/${slug}/`);
}

export function homeHref(lang: 'es' | 'en'): string {
  return lang === 'es' ? withBase('/') : withBase('en/');
}

export function archiveHref(lang: 'es' | 'en'): string {
  return lang === 'es' ? withBase('archivo/') : withBase('en/archive/');
}

export function curiositiesHref(lang: 'es' | 'en'): string {
  return lang === 'es'
    ? withBase('curiosidades/')
    : withBase('en/curiosities/');
}

export function rssHref(lang: 'es' | 'en'): string {
  return lang === 'es' ? withBase('rss.xml') : withBase('en/rss.xml');
}

export function rssPageHref(lang: 'es' | 'en'): string {
  return lang === 'es' ? withBase('rss/') : withBase('en/rss/');
}
