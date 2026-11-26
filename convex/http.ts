import { getAuthUserId } from '@convex-dev/auth/server';
import { httpRouter } from 'convex/server';
import { ConvexError } from 'convex/values';

import { internal } from './_generated/api';
import { httpAction } from './_generated/server';
import { appReturnUrl } from './lib/authReturn';
import { env } from './lib/env';
import { clientIp, ipHash } from './lib/rateLimit';

const http = httpRouter();

// No cookies are involved (auth is an explicit bearer token), so a wildcard origin is safe here.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

/** Guest vote with a per-IP rate limit (Convex functions can't see the IP, HTTP actions can). */
http.route({
  path: '/vote',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'bad json' }, { status: 400, headers: cors });
    }
    const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');
    try {
      await ctx.runMutation(internal.plans.vote, {
        token: str('token'),
        guestToken: str('guestToken'),
        displayName: str('displayName'),
        eventId: str('eventId'),
        ipHash: await ipHash(clientIp(req.headers), env.IP_HASH_SALT),
        // The vote page sends the session's access token when signed in.
        userId: (await getAuthUserId(ctx as unknown as Parameters<typeof getAuthUserId>[0])) ?? undefined,
      });
      return Response.json({ ok: true }, { headers: cors });
    } catch (e) {
      const error = e instanceof ConvexError ? String(e.data) : 'server error';
      return Response.json({ error }, { status: error === 'rate limited' ? 429 : e instanceof ConvexError ? 400 : 500, headers: cors });
    }
  }),
});
http.route({ path: '/vote', method: 'OPTIONS', handler: httpAction(async () => new Response(null, { headers: cors })) });

/** Share card PNG (link preview + option B image). /card?t=<shareToken> */
http.route({
  path: '/card',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const token = new URL(req.url).searchParams.get('t') ?? '';
    const png = await ctx.runAction(internal.card.render, { token });
    if (!png) return new Response('not found', { status: 404 });
    return new Response(png, {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300', 'Access-Control-Allow-Origin': '*' },
    });
  }),
});

/** Native OAuth return: Convex Auth only redirects to http(s), so this hands the code straight to the app's auth session. */
http.route({
  path: '/auth/app',
  method: 'GET',
  handler: httpAction(async (_ctx, req) => {
    const Location = appReturnUrl(new URL(req.url).searchParams, !env.SITE_URL.startsWith('https://'));
    return new Response(null, { status: 302, headers: { Location } });
  }),
});

export default http;
