import { httpRouter } from 'convex/server';
import { ConvexError } from 'convex/values';

import { api, internal } from './_generated/api';
import { httpAction, type ActionCtx } from './_generated/server';
import { appReturnUrl } from './lib/authReturn';
import { asked, sessionCookie } from './lib/databaseGate';
import { env } from './lib/env';
import { isExperimentStep } from './lib/flags';
import { outcomeOf, SHOWN_MAX } from './lib/learn';
import { readEvent } from './lib/mailState';
import { FUNNEL_STEPS } from './lib/plan';
import { clientIp, saltedHash } from './lib/rateLimit';
import { verifySvix } from './lib/reply';
import { isBot } from './lib/scans';
import { updateResponse } from './lib/updates';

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
  // Experiment counts (docs/tech/FLAGS.md §7): `x:<key>:<variant>:<seen|goal>` of an experiment in the registry.
  if (typeof step !== 'string' || !((FUNNEL_STEPS as readonly string[]).includes(step) || isExperimentStep(step))) return 'bad step';
  // `city`: only the app's `use_` steps count per city.
  await ctx.runMutation(internal.funnel.count, { step, ipHash: await ipOf(req), city: strOf(body)('city').slice(0, 60) || undefined });
});

/** The feed's outcome rows (convex/learn.ts): the cards it showed (`shown`), or one of them that was opened (`opened`: its key). */
postRoute('/learn', async (ctx, body, req) => {
  const ipHash = await ipOf(req);
  if (typeof body.opened === 'string') return void (await ctx.runMutation(internal.learn.opened, { key: body.opened.slice(0, 40), ipHash }));
  const rows = (Array.isArray(body.shown) ? body.shown.slice(0, SHOWN_MAX) : []).flatMap((raw) => outcomeOf(raw) ?? []);
  if (rows.length === 0) return 'bad rows';
  await ctx.runMutation(internal.learn.shown, { rows, ipHash });
});

/** The app's sign of life (convex/pulse.ts): this install was open, on this platform and version, with or without an account. */
postRoute('/pulse', async (ctx, body, req) => {
  const str = strOf(body);
  const platform = str('platform');
  if (platform !== 'ios' && platform !== 'android' && platform !== 'web') return 'bad platform';
  if (str('deviceId').length < 8) return 'bad device';
  // "Nutzung mitzählen" switched off (docs/tech/NUMBERS.md "The off switch"): the install's row goes.
  if (body.off === true) {
    await ctx.runMutation(internal.pulse.forget, { deviceId: str('deviceId'), ipHash: await ipOf(req) });
    return;
  }
  await ctx.runMutation(internal.pulse.beat, {
    deviceId: str('deviceId'),
    platform,
    version: str('version'),
    city: str('city').slice(0, 60) || undefined,
    ipHash: await ipOf(req),
    // Only this yes or no reaches the row, never who. A token that can't be checked (run out while the app slept): unset.
    account: await viewerOf(ctx).then(
      (viewer) => viewer !== undefined,
      () => undefined,
    ),
  });
});

/** "Stimmt was nicht?" (convex/reports.ts). */
postRoute('/report', async (ctx, body, req) => {
  const str = strOf(body);
  const kind = str('kind');
  if (kind !== 'event' && kind !== 'place' && kind !== 'gathering') return 'bad kind';
  await ctx.runMutation(internal.reports.send, {
    kind,
    id: str('id'),
    reason: str('reason'),
    note: str('note') || undefined,
    email: str('email') || undefined,
    name: str('name') || undefined,
    goodFaith: body.goodFaith === true || undefined,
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

/** Share card PNG. /card?t=<shareToken>: 1200×630 for the link preview; with `&f=p` 1080×1350, the picture of option B. */
http.route({
  path: '/card',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const q = new URL(req.url).searchParams;
    const token = (q.get('t') ?? '').slice(0, 64);
    return png(ctx, req, 300, () => ctx.runAction(internal.card.render, { token, portrait: q.get('f') === 'p' }));
  }),
});

/** Instagram story pictures (docs/tech/SHARING.md "Story"): /story?k=e|r&id=<event or round id>&p=bg|sticker, &own=<any>: with the Place's own sentence */
http.route({
  path: '/story',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const q = new URL(req.url).searchParams;
    const arg = (k: string) => (q.get(k) ?? '').slice(0, 64);
    // Five minutes, like the share card: seats and the deal goal move as people join.
    return png(ctx, req, 300, () => ctx.runAction(internal.card.story, { kind: arg('k'), id: arg('id'), part: arg('p'), own: !!arg('own') }));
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

/** A Place's printed sign as a picture (convex/doorSign.tsx): /doorsign?c=<code, with `t` for the table card>&bw=1&l=de|en */
http.route({
  path: '/doorsign',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const q = new URL(req.url).searchParams;
    // A day: the code never changes, only a renamed Place makes a new picture. Lower case first: a code typed in capitals is the same sign.
    return png(ctx, req, 86400, () => ctx.runAction(internal.doorSign.render, { segment: (q.get('c') ?? '').slice(0, 16).toLowerCase(), bw: q.get('bw') === '1', lang: (q.get('l') ?? '').slice(0, 2) }));
  }),
});

/** One scan of a printed sign (convex/scans.ts), sent by the page behind mitda.de/s/<code>. Previews and crawlers are not scans. */
postRoute('/scan', async (ctx, body, req) => {
  if (isBot(req.headers.get('user-agent'))) return;
  await ctx.runMutation(internal.scans.count, { segment: strOf(body)('code').slice(0, 16), ipHash: await ipOf(req) });
});

/** One view of a Place's link page or one tap on it (convex/placePage.ts), sent by the page behind mitda.de/@handle. */
postRoute('/hit', async (ctx, body, req) => {
  if (isBot(req.headers.get('user-agent'))) return;
  const str = strOf(body);
  await ctx.runMutation(internal.placePage.count, { handle: str('handle').slice(0, 40), what: str('what').slice(0, 20), ipHash: await ipOf(req) });
});

/**
 * The sender's one webhook: mail that came in (docs/tech/ADMIN.md "Mail in") and what became of ours (docs/tech/MAIL.md). Svix signature over the raw body, so its own route, no CORS.
 * Answers fast; the body is fetched and filed by inbound.fetch. 503 without a secret (fail closed), 400 for a bad signature.
 */
http.route({
  path: '/resend/inbound',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    if (!env.RESEND_WEBHOOK_SECRET) return new Response('not configured', { status: 503 });
    const body = await req.text();
    const h = (k: string) => req.headers.get(k) ?? '';
    const ok = await verifySvix({ secret: env.RESEND_WEBHOOK_SECRET, id: h('svix-id'), timestamp: h('svix-timestamp'), signature: h('svix-signature'), body, now: Date.now() });
    if (!ok) return new Response('bad signature', { status: 400 });
    let event: { type?: unknown; data?: Record<string, unknown> };
    try {
      event = JSON.parse(body);
    } catch {
      return new Response('bad json', { status: 400 });
    }
    // What became of a mail of ours (convex/mails.ts).
    const news = readEvent(event ?? {});
    if (news) await ctx.runMutation(internal.mails.event, news);
    // One of ours came back: only the mail about changed terms has to know (convex/legal.ts).
    if (['email.bounced', 'email.failed', 'email.suppressed'].includes(String(event?.type)) && typeof event.data?.email_id === 'string') await ctx.runMutation(internal.legal.bounced, { mailId: event.data.email_id, to: Array.isArray(event.data.to) ? event.data.to.filter((x): x is string => typeof x === 'string').slice(0, 5) : [] });
    if (event?.type !== 'email.received') return new Response(null, { status: 200 });
    const d = event.data ?? {};
    const str = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');
    const list = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 320)) : []);
    const emailId = str(d.email_id, 200);
    if (!emailId) return new Response('no email_id', { status: 400 });
    await ctx.runMutation(internal.inbound.accept, { emailId, from: str(d.from, 320), to: [...list(d.to), ...list(d.received_for)].slice(0, 50), subject: str(d.subject, 500) || undefined });
    return new Response(null, { status: 200 });
  }),
});

/** The unsubscribe button of a mail program (RFC 8058): a POST, without a page or a sign-in. Opened as a link, it leads to the page that asks. */
const offTokenOf = (req: Request) => new URL(req.url).searchParams.get('t') ?? '';
http.route({
  path: '/mail-off',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    await ctx.runMutation(api.mails.setOff, { token: offTokenOf(req), off: true });
    return new Response(null, { status: 200 });
  }),
});
http.route({ path: '/mail-off', method: 'GET', handler: httpAction(async (_, req) => Response.redirect(`${env.SITE_URL}/mail-off?t=${encodeURIComponent(offTokenOf(req))}`, 302)) });

/** For an uptime monitor (docs/tech/ERRORS.md "Jobs"): 200 while the backend answers and its jobs run, else 503. Says no more than that. */
http.route({
  path: '/health',
  method: 'GET',
  handler: httpAction(async (ctx) => {
    const ok = await ctx.runQuery(internal.jobs.healthy, { now: Date.now() });
    return new Response(ok ? 'ok' : 'jobs late', { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
  }),
});

/**
 * The proxy asks here before it lets a request through to the database dashboard (convex/database.ts): 200 lets it pass,
 * any other answer is what the browser gets. The address in `Location` is whole: the proxy would read a path as its own.
 */
http.route({
  path: '/database-gate',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const { link, session } = asked(req.headers);
    const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
    const opened = link && (await ctx.runMutation(internal.database.redeem, { token: link }));
    if (opened) return new Response(null, { status: 302, headers: { ...headers, Location: `${env.DASHBOARD_URL}/`, 'Set-Cookie': sessionCookie(opened) } });
    if (session && (await ctx.runQuery(internal.database.allowed, { token: session, now: Date.now() }))) return new Response(null, { status: 200, headers });
    return new Response('403', { status: 403, headers });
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

/**
 * Our own update server (convex/updates.ts, docs/tech/RELEASE.md §3), the expo-updates protocol v1: a store build asks on
 * launch with its platform, native fingerprint and channel, and gets the newest update for those or a 204.
 */
http.route({
  path: '/updates',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const h = (k: string) => (req.headers.get(k) ?? '').slice(0, 200);
    const platform = h('expo-platform');
    if (h('expo-protocol-version') !== '1' || (platform !== 'ios' && platform !== 'android') || !h('expo-runtime-version')) {
      return new Response('not an expo-updates v1 request', { status: 400 });
    }
    const newest = await ctx.runQuery(internal.updates.newest, { channel: h('expo-channel-name') || 'production', platform, runtimeVersion: h('expo-runtime-version') });
    const { status, headers, body } = updateResponse(newest ?? undefined, h('expo-current-update-id'), h('expo-embedded-update-id'));
    return new Response(body, { status, headers });
  }),
});

export default http;
