import type { MiddlewareFunction, MiddlewareSettings } from 'expo-server';

import { startRedirect } from '@/utils/start';

export const unstable_settings: MiddlewareSettings = { matcher: { methods: ['GET'], patterns: ['/'] } };

/**
 * mitda.de/ for a browser that has never been in the feed: the start page (docs/tech/SITE.md). Decided here, on the
 * server, so nobody sees the wrong page flash. Never cached: the answer depends on the visitor's cookie.
 */
const middleware: MiddlewareFunction = (request) => {
  const to = startRedirect(request.url, request.headers.get('cookie'));
  // A relative Location: behind the proxy `request.url` carries the internal host.
  if (to) return new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'private, no-store', Vary: 'Cookie' } });
};

export default middleware;
