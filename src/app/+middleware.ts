import type { MiddlewareFunction, MiddlewareSettings } from 'expo-server';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { queryClock } from '@/utils/clock';
import { indexLive, quick, siteUrl } from '@/utils/seo';
import { robotsTxt, sitemapXml, STATIC_PATHS } from '@/utils/sitemap';
import { startRedirect } from '@/utils/start';

export const unstable_settings: MiddlewareSettings = { matcher: { methods: ['GET'], patterns: ['/', '/fuer-laeden', '/ueber', '/robots.txt', '/sitemap.xml'] } };

// Renamed 2026-11-28: links already out there (mails, posters, chats) keep working.
const MOVED: Record<string, string> = { '/fuer-laeden': '/for-places', '/ueber': '/about' };

/** sitemap.xml: the site pages, and once the app is out every published event and place (docs/tech/SEO.md). */
async function sitemap(origin: string) {
  const live = indexLive ? await quick(api.seo.sitemap, { now: queryClock(Date.now(), HOUR) }) : null;
  const entries = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...(live?.places ?? []).map((p) => ({ path: `/p/${p.id}`, at: p.at })),
    ...(live?.events ?? []).map((e) => ({ path: `/e/${e.id}`, at: e.at })),
  ];
  return new Response(sitemapXml(origin, entries), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

/**
 * mitda.de/ for a browser that has never been in the feed: the start page (docs/tech/SITE.md). Decided here, on the
 * server, so nobody sees the wrong page flash. Never cached: the answer depends on the visitor's cookie.
 */
const middleware: MiddlewareFunction = async (request) => {
  const url = new URL(request.url);
  // The origin from the env: behind the proxy `request.url` carries the internal host.
  const origin = siteUrl('/', request).replace(/\/$/, '');
  if (url.pathname === '/robots.txt') return new Response(robotsTxt(origin), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
  if (url.pathname === '/sitemap.xml') return sitemap(origin);
  const moved = MOVED[url.pathname];
  if (moved) return new Response(null, { status: 301, headers: { Location: `${moved}${url.search}` } });
  const to = startRedirect(request.url, request.headers.get('cookie'));
  // A relative Location: behind the proxy `request.url` carries the internal host.
  if (to) return new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'private, no-store', Vary: 'Cookie' } });
};

export default middleware;
