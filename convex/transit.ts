import { v } from 'convex/values';

import { internal } from './_generated/api';
import { action, internalMutation, type ActionCtx } from './_generated/server';
import { env } from './lib/env';
import { caller, tryHit } from './lib/rateLimit';
import {
  inArea,
  legUrl,
  pickHome,
  pickLeg,
  planUrl,
  publishedUntil,
  toSpots,
  unpublished,
  type GeoHit,
  type HomeAnswer,
  type Itinerary,
  type LatLng,
  type LegAnswer,
  type PlanAnswer,
  type Spot,
} from './lib/transit';

export type { LegAnswer, Mode } from './lib/transit';

// "Wie komm ich heim?" (docs/tech/TRANSIT.md): thin proxy to our self-hosted MOTIS (TRANSIT_URL).
// Nothing is stored and the home location is never logged: the device keeps the home stop and its answers.
// No account needed, and every call holds an action slot for up to TIMEOUT_MS, so each is limited per account, else
// per IP hash (`allowed`); a limited call gets the same answer as an unreachable MOTIS.

// The timetable only covers Saxony, so its local time is Berlin time.
export const TZ = 'Europe/Berlin';
const TIMEOUT_MS = 3_000; // slower than this: "no connection found", the maps apps stay one tap away
const latLng = v.object({ lat: v.number(), lng: v.number() });

const WINDOW_MS = 10 * 60_000;

/** Actions can't write: the counter behind `allowed`. */
export const limit = internalMutation({
  args: { key: v.string(), limit: v.number(), windowMs: v.number() },
  handler: (ctx, a) => tryHit(ctx, a.key, a.limit, a.windowMs),
});

/** False once the caller used up `name` (per account, else the bigger per-IP limit: a café's Wi-Fi is one IP). */
export async function allowed(ctx: ActionCtx, name: string, perUser: number, perIp: number, windowMs = WINDOW_MS): Promise<boolean> {
  const who = await caller(ctx);
  return ctx.runMutation(internal.transit.limit, { key: `${name}:${who.key}`, limit: who.user ? perUser : perIp, windowMs });
}

/** GET from MOTIS; null when it's off, down, slow or answers an error. Logs reasons, never the URL. */
export async function motis<T>(path: string): Promise<T | null> {
  if (!env.TRANSIT_URL) return null;
  try {
    const res = await fetch(`${env.TRANSIT_URL.replace(/\/$/, '')}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) {
      console.warn(`transit ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (e) {
    // Message and cause name the host and the reason (DNS, refused, timeout); the URL with the home stop is never logged.
    const err = e as Error & { cause?: { code?: string; message?: string } };
    console.warn('transit unreachable', err.name, err.message, err.cause?.code ?? err.cause?.message ?? '');
    return null;
  }
}

// Published timetable range (transit/run.sh copies MOTIS' timetable_metrics.json into its web folder). Changes once a
// day at most, so each warm isolate keeps it for a while; a failed read is retried sooner and never blocks an answer.
let published: { until: number | null; at: number } | undefined;
async function publishedEnd(now: number) {
  if (!published || now - published.at > (published.until === null ? 60_000 : 10 * 60_000)) {
    published = { until: publishedUntil(await motis<unknown>('/timetable_metrics.json'), TZ), at: now };
  }
  return published.until;
}

/**
 * The answer behind `home`, shared with the night reminder (convex/homeReminders.ts) so both always agree.
 * Never throws; logs reasons only, never positions.
 */
export async function homeAnswer(from: LatLng, home: LatLng, after: number): Promise<HomeAnswer> {
  const now = Date.now();
  if (!inArea(from) || !inArea(home) || !Number.isFinite(after)) return { kind: 'unknown' };
  const start = Math.max(after, now - 5 * 60_000);
  if (start > now + 400 * 86_400_000) return { kind: 'unknown' };
  try {
    // In parallel: the metrics are usually cached, and the plan answer is wasted only beyond the published range.
    const [until, res] = await Promise.all([
      publishedEnd(now),
      motis<{ itineraries?: Itinerary[] }>(planUrl('', from, home, start, TZ)),
    ]);
    if (until !== null && unpublished(start, until, TZ)) return { kind: 'unpublished', until };
    return res ? pickHome(res.itineraries ?? [], start, TZ) : { kind: 'unknown' };
  } catch (e) {
    // Never fail the page over the way home. Logs the reason only, never the positions.
    console.error('transit home failed', (e as Error).message);
    return { kind: 'unknown' };
  }
}

/** Last connection from a venue to the home stop, leaving no earlier than `after` (the event's end, or now). */
export const home = action({
  args: { from: latLng, home: latLng, after: v.number() },
  // A page asks once per 5 minutes (src/hooks/use-home.ts): 100 is a lot of pages.
  handler: async (ctx, { from, home, after }): Promise<HomeAnswer> =>
    (await allowed(ctx, 'transitHome', 100, 300)) ? homeAnswer(from, home, after) : { kind: 'unknown' },
});

/** Home picker search: addresses, stops and places. Name, town and position only, never MOTIS ids (they change per import). */
export const search = action({
  args: { text: v.string() },
  handler: async (ctx, { text }): Promise<Spot[]> => {
    const q = text.trim();
    if (q.length < 2 || q.length > 80 || !(await allowed(ctx, 'transitGeo', 60, 200))) return [];
    const res = await motis<GeoHit[]>(`/api/v1/geocode?${new URLSearchParams({ text: q, language: 'de' })}`);
    return toSpots(res ?? []);
  },
});

/** "Mein Standort verwenden": the nearest address to a position, to name it. The position itself isn't stored or logged. */
export const here = action({
  args: { at: latLng },
  handler: async (ctx, { at }): Promise<Spot | null> => {
    if (!inArea(at) || !(await allowed(ctx, 'transitGeo', 60, 200))) return null;
    const res = await motis<GeoHit[]>(`/api/v1/reverse-geocode?${new URLSearchParams({ place: `${at.lat},${at.lng}`, type: 'ADDRESS' })}`);
    const spot = toSpots(res ?? [], 1)[0];
    // Name from the address, position from the phone: the person is exactly where they are.
    return spot ? { ...spot, lat: at.lat, lng: at.lng } : null;
  },
});

const mode = v.union(v.literal('walk'), v.literal('transit'), v.literal('car'));

/** One leg of an evening: from the previous stop to the next, arriving by `arriveBy`. Positions are venues, never logged. */
export const leg = action({
  args: { from: latLng, to: latLng, arriveBy: v.number(), mode },
  // An evening has up to 3 legs, re-asked every 5 minutes and on each mode switch (src/hooks/use-legs.ts).
  handler: async (ctx, { from, to, arriveBy, mode }): Promise<LegAnswer> => {
    const now = Date.now();
    if (!inArea(from) || !inArea(to) || !Number.isFinite(arriveBy) || arriveBy < now - 3_600_000 || arriveBy > now + 400 * 86_400_000) {
      return { kind: 'unknown' };
    }
    if (!(await allowed(ctx, 'transitLeg', 150, 450))) return { kind: 'unknown' };
    const res = await motis<PlanAnswer>(legUrl('', from, to, arriveBy, mode));
    return res ? pickLeg(res, arriveBy, mode) : { kind: 'unknown' };
  },
});
