import { getCollection, type CollectionEntry } from 'astro:content';
import type { Lang } from '../i18n/ui';

export type JournalEntry = CollectionEntry<'entries'>;

export async function getEntriesByLang(lang: Lang): Promise<JournalEntry[]> {
  const all = await getCollection(
    'entries',
    ({ data }) => data.lang === lang && !data.draft,
  );
  return all.sort((a, b) => {
    const dateDiff = b.data.date.getTime() - a.data.date.getTime();
    if (dateDiff !== 0) return dateDiff;
    return b.data.number - a.data.number;
  });
}

export async function findPairedEntry(
  pairId: string,
  targetLang: Lang,
): Promise<JournalEntry | undefined> {
  const matches = await getCollection(
    'entries',
    ({ data }) => data.pairId === pairId && data.lang === targetLang && !data.draft,
  );
  return matches[0];
}

export function estimateReadingTime(markdownBody: string | undefined): number {
  if (!markdownBody) return 1;
  const words = markdownBody
    .replace(/[#>*_`[\]()]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 210));
}

export function formatEntryDate(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatShortDate(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatEntryNumber(num: number): string {
  return `#${String(num).padStart(3, '0')}`;
}
