import { httpRouter } from 'convex/server';
import { ConvexError } from 'convex/values';

import { internal } from './_generated/api';
import { httpAction, type ActionCtx } from './_generated/server';
import { appReturnUrl } from './lib/authReturn';
import { env } from './lib/env';
import { FUNNEL_STEPS } from './lib/plan';
import { clientIp, saltedHash } from './lib/rateLimit';

const http = httpRouter();

// No cookies are involved (auth is an explicit bearer token), so a wildcard origin is safe here.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers: cors });
const IMAGES_PER_HOUR = 300; // per IP for /card and /og: link-preview crawlers share IPs, a script rendering PNGs doesn't get far

const ipOf = (req: Request) => saltedHash(clientIp(req.headers));
/** The signed-in caller (the page sends its access token), or undefined for guests and banned accounts. */
const viewerOf = async (ctx: ActionCtx) => (await ctx.runQuery(internal.devices.viewer, {})) ?? undefined;

/**
 * A JSON POST route with CORS and its preflight, through HTTP for the per-IP rate limit (functions can't see the IP).
 * Bad JSON is 'bad json'; `run` returns an error string for bad input. A ConvexError from the mutation is 400
 * ('rate limited': 429), anything else 500.
 */
function postRoute(path: string, run: (ctx: ActionCtx, body: Record<string, unknown>, req: Request) => Promise<string | void>) {
  http.route({
    path,
    method: 'POST',
    handler: httpAction(async (ctx, req) => {
      const body: unknown = await req.json().catch(() => null);
      if (!body || typeof body !== 'object') return fail('bad json');
      try {
        const bad = await run(ctx, body as Record<string, unknown>, req);
        return bad ? fail(bad) : Response.json({ ok: true }, { headers: cors });
      } catch (e) {
        const error = e instanceof ConvexError ? String(e.data) : 'server error';
        return fail(error, error === 'rate limited' ? 429 : e instanceof ConvexError ? 400 : 500);
      }
    }),
  });
  http.route({ path, method: 'OPTIONS', handler: httpAction(async () => new Response(null, { headers: cors })) });
}

const strOf = (body: Record<string, unknown>) => (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');

/** Guest vote with a per-IP rate limit. */
postRoute('/vote', async (ctx, body, req) => {
  const str = strOf(body);
  await ctx.runMutation(internal.plans.vote, {
    token: str('token'),
    guestToken: str('guestToken'),
    displayName: str('displayName'),
    // Option ids, events and places alike (`plans.vote`). `eventId`: builds from before several picks were possible.
    eventIds: Array.isArray(body.eventIds) ? body.eventIds.filter((x) => typeof x === 'string').slice(0, 10) : [str('eventId')],
    out: body.out === true,
    ipHash: await ipOf(req),
    userId: await viewerOf(ctx),
  });
});

/** Vote page funnel (convex/funnel.ts): one anonymous count per step. */
postRoute('/funnel', async (ctx, body, req) => {
  const step = body.step;
  if (typeof step !== 'string' || !(FUNNEL_STEPS as readonly string[]).includes(step)) return 'bad step';
  await ctx.runMutation(internal.funnel.count, { step, ipHash: await ipOf(req) });
});

/** "Stimmt was nicht?" (convex/reports.ts). */
postRoute('/report', async (ctx, body, req) => {
  const str = strOf(body);
  const kind = str('kind');
  if (kind !== 'event' && kind !== 'place') return 'bad kind';
  await ctx.runMutation(internal.reports.send, {
    kind,
    id: str('id'),
    reason: str('reason'),
    note: str('note') || undefined,
    email: str('email') || undefined,
    ipHash: await ipOf(req),
    userId: await viewerOf(ctx),
  });
});

/** A PNG response, or 404 / 429. Rendering is the expensive part, so the IP limit comes first. */
async function png(ctx: ActionCtx, req: Request, maxAge: number, render: () => Promise<ArrayBuffer | null>) {
  if (!(await ctx.runMutation(internal.devices.ipHit, { key: `png:${await ipOf(req)}`, limit: IMAGES_PER_HOUR }))) {
    return new Response('rate limited', { status: 429 });
  }
  const image = await render();
  if (!image) return new Response('not found', { status: 404 });
  return new Response(image, { headers: { 'Content-Type': 'image/png', 'Cache-Control': `public, max-age=${maxAge}`, 'Access-Control-Allow-Origin': '*' } });
}

/** Share card PNG (link preview + option B image). /card?t=<shareToken> */
http.route({
  path: '/card',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const token = (new URL(req.url).searchParams.get('t') ?? '').slice(0, 64);
    return png(ctx, req, 300, () => ctx.runAction(internal.card.render, { token }));
  }),
});

/** Branded link preview picture for an event, place or site page (docs/tech/SEO.md). /og?k=e|p|s&id=<id or path> */
http.route({
  path: '/og',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const q = new URL(req.url).searchParams;
    // An hour: crawlers fetch it once per share; a changed event shows its new card after that.
    return png(ctx, req, 3600, () => ctx.runAction(internal.card.og, { kind: (q.get('k') ?? '').slice(0, 8), id: (q.get('id') ?? '').slice(0, 64) }));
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
