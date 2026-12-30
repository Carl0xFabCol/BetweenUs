import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { copy } from '../../i18n/ui';
import { getEntriesByLang } from '../../lib/entries';
import { entryHref, homeHref, withBase } from '../../lib/urls';

export async function GET(context: APIContext) {
  const t = copy.en;
  const entries = await getEntriesByLang('en');
  const baseSite = context.site ?? new URL('https://example.github.io');
  const channelSite = new URL(homeHref('en'), baseSite);

  return rss({
    title: t.siteTitle,
    description: t.siteDescription,
    site: channelSite,
    stylesheet: withBase('rss.xsl'),
    customData: '<language>en-us</language>',
    items: entries.map((entry) => ({
      title: entry.data.title,
      description: entry.data.summary,
      pubDate: entry.data.date,
      link: entryHref('en', entry.data.slug),
    })),
  });
}
