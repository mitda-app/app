// robots.txt and sitemap.xml, served by src/app/+middleware.ts (docs/tech/SEO.md).

/** The public pages that are always in the index. */
export const STATIC_PATHS = ['/hallo', '/about', '/for-places', '/get', '/legal/imprint', '/legal/privacy', '/legal/terms', '/legal/partners'];

/** Crawl everything a link can reach (link-preview bots need /v/ and /e/), except the dashboard and sign-in. */
export const robotsTxt = (origin: string) => `User-agent: *\nDisallow: /manage/\nDisallow: /auth/\n\nSitemap: ${origin}/sitemap.xml\n`;

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** `entries`: paths with their last change, if known. */
export function sitemapXml(origin: string, entries: { path: string; at?: number }[]) {
  const urls = entries.map(({ path, at }) => `<url><loc>${xml(origin + path)}</loc>${at ? `<lastmod>${day(at)}</lastmod>` : ''}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
