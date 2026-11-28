import type { MiddlewareFunction, MiddlewareSettings } from 'expo-server';

import { startRedirect } from '@/utils/start';

export const unstable_settings: MiddlewareSettings = { matcher: { methods: ['GET'], patterns: ['/', '/fuer-laeden', '/ueber'] } };

// Renamed 2026-11-28: links already out there (mails, posters, chats) keep working.
const MOVED: Record<string, string> = { '/fuer-laeden': '/for-places', '/ueber': '/about' };

/**
 * mitda.de/ for a browser that has never been in the feed: the start page (docs/tech/SITE.md). Decided here, on the
 * server, so nobody sees the wrong page flash. Never cached: the answer depends on the visitor's cookie.
 */
const middleware: MiddlewareFunction = (request) => {
  const url = new URL(request.url);
  const moved = MOVED[url.pathname];
  if (moved) return new Response(null, { status: 301, headers: { Location: `${moved}${url.search}` } });
  const to = startRedirect(request.url, request.headers.get('cookie'));
  // A relative Location: behind the proxy `request.url` carries the internal host.
  if (to) return new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'private, no-store', Vary: 'Cookie' } });
};

export default middleware;
