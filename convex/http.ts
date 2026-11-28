import { getAuthUserId } from '@convex-dev/auth/server';
import { httpRouter } from 'convex/server';
import { ConvexError } from 'convex/values';

import { internal } from './_generated/api';
import { httpAction } from './_generated/server';
import { appReturnUrl } from './lib/authReturn';
import { env } from './lib/env';
import { FUNNEL_STEPS } from './lib/plan';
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
        // Option ids, events and places alike (`plans.vote`). `eventId`: builds from before several picks were possible.
        eventIds: Array.isArray(body.eventIds) ? body.eventIds.filter((x) => typeof x === 'string').slice(0, 10) : [str('eventId')],
        out: body.out === true,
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

/** Vote page funnel (convex/funnel.ts): one anonymous count per step. Through HTTP for the per-IP rate limit. */
http.route({
  path: '/funnel',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    const body: Record<string, unknown> = await req.json().catch(() => ({}));
    const step = body.step;
    if (typeof step !== 'string' || !(FUNNEL_STEPS as readonly string[]).includes(step)) return Response.json({ error: 'bad step' }, { status: 400, headers: cors });
    try {
      await ctx.runMutation(internal.funnel.count, { step, ipHash: await ipHash(clientIp(req.headers), env.IP_HASH_SALT) });
      return Response.json({ ok: true }, { headers: cors });
    } catch (e) {
      const limited = e instanceof ConvexError && e.data === 'rate limited';
      return Response.json({ error: limited ? 'rate limited' : 'server error' }, { status: limited ? 429 : 500, headers: cors });
    }
  }),
});
http.route({ path: '/funnel', method: 'OPTIONS', handler: httpAction(async () => new Response(null, { headers: cors })) });

/** "Stimmt was nicht?" (convex/reports.ts): through HTTP for the same reason as the guest vote, the per-IP rate limit. */
http.route({
  path: '/report',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    const body: Record<string, unknown> = await req.json().catch(() => ({}));
    const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');
    const kind = str('kind');
    if (kind !== 'event' && kind !== 'place') return Response.json({ error: 'bad json' }, { status: 400, headers: cors });
    try {
      await ctx.runMutation(internal.reports.send, {
        kind,
        id: str('id'),
        reason: str('reason'),
        note: str('note') || undefined,
        email: str('email') || undefined,
        ipHash: await ipHash(clientIp(req.headers), env.IP_HASH_SALT),
        userId: (await getAuthUserId(ctx as unknown as Parameters<typeof getAuthUserId>[0])) ?? undefined,
      });
      return Response.json({ ok: true }, { headers: cors });
    } catch (e) {
      const error = e instanceof ConvexError ? String(e.data) : 'server error';
      return Response.json({ error }, { status: error === 'rate limited' ? 429 : e instanceof ConvexError ? 400 : 500, headers: cors });
    }
  }),
});
http.route({ path: '/report', method: 'OPTIONS', handler: httpAction(async () => new Response(null, { headers: cors })) });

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

/** Branded link preview picture for an event, place or site page (docs/tech/SEO.md). /og?k=e|p|s&id=<id or path> */
http.route({
  path: '/og',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const q = new URL(req.url).searchParams;
    const png = await ctx.runAction(internal.card.og, { kind: q.get('k') ?? '', id: (q.get('id') ?? '').slice(0, 64) });
    if (!png) return new Response('not found', { status: 404 });
    // An hour: crawlers fetch it once per share; a changed event shows its new card after that.
    return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*' } });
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
