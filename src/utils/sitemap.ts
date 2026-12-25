// robots.txt and sitemap.xml, served by src/app/+middleware.ts (docs/tech/SEO.md).

import { HELP, HELP_TOPICS, helpPath } from '../screens/site/help/articles.ts';

/** The public pages that are always in the index. */
export const STATIC_PATHS = ['/hello', '/about', '/partners', '/for-places', '/for-organizers', '/for-brands', '/help', ...[...HELP_TOPICS, ...HELP.map((a) => a.slug)].map(helpPath), '/press', '/changelog', '/get', '/legal/imprint', '/legal/privacy', '/legal/terms', '/legal/partners', '/legal/ai'];

/** Crawl everything a link can reach (link-preview bots need /v/ and /e/), except the dashboard and sign-in. */
export const robotsTxt = (origin: string) => `User-agent: *\nDisallow: /manage/\nDisallow: /auth/\n\nSitemap: ${origin}/sitemap.xml\n`;

type Dated = { at: number };
/**
 * What goes in once the app is out (`seo.sitemap`): every published place and event, and the curated lists: /lists
 * (when there is a list; changed when the newest was checked), each list and each author's profile. A backend from
 * before the lists returns neither `guides` nor `authors`.
 */
export function liveEntries(live: { places: ({ id: string } & Dated)[]; events: ({ id: string } & Dated)[]; guides?: ({ slug: string } & Dated)[]; authors?: ({ slug: string } & Dated)[] }) {
  const guides = live.guides ?? [];
  return [
    ...live.places.map((p) => ({ path: `/p/${p.id}`, at: p.at })),
    ...live.events.map((e) => ({ path: `/e/${e.id}`, at: e.at })),
    ...(guides.length ? [{ path: '/lists', at: Math.max(...guides.map((g) => g.at)) }] : []),
    ...guides.map((g) => ({ path: `/lists/${g.slug}`, at: g.at })),
    ...(live.authors ?? []).map((a) => ({ path: `/by/${a.slug}`, at: a.at })),
  ];
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** `entries`: paths with their last change, if known. */
export function sitemapXml(origin: string, entries: { path: string; at?: number }[]) {
  const urls = entries.map(({ path, at }) => `<url><loc>${xml(origin + path)}</loc>${at ? `<lastmod>${day(at)}</lastmod>` : ''}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
