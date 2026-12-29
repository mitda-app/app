import { v } from 'convex/values';

import { internal } from './_generated/api';
import { action, internalMutation, type ActionCtx } from './_generated/server';
import { env } from './lib/env';
import { CITY_TZ, DAY, HOUR, MIN } from './lib/time';
import { travelMode as mode } from './schema';
import { caller, countersOf, tryHits } from './lib/rateLimit';
import {
  geocodeUrl,
  inArea,
  legUrl,
  nextDoor,
  pickHome,
  pickLeg,
  pickWay,
  planUrl,
  publishedUntil,
  toSpots,
  unpublished,
  wayWindow,
  type GeoHit,
  type HomeAnswer,
  type Itinerary,
  type LatLng,
  type LegAnswer,
  type Mode,
  type PlanAnswer,
  type Spot,
  type WayAnswer,
} from './lib/transit';

export type { LegAnswer, Mode } from './lib/transit';

// "Wie komm ich heim?" (docs/tech/TRANSIT.md): thin proxy to our self-hosted MOTIS (TRANSIT_URL).
// Nothing is stored and the home location is never logged: the device keeps the home stop and its answers.
// No account needed, and every call holds an action slot for up to TIMEOUT_MS, so each is limited per account, else
// per IP hash (`allowed`); a limited call gets the same answer as an unreachable MOTIS.

// The timetable only covers Saxony, so its local time is Berlin time.
export const TZ = CITY_TZ;
const TIMEOUT_MS = 3_000; // slower than this: the card says the planner is not answering, the maps apps stay one tap away
const latLng = v.object({ lat: v.number(), lng: v.number() });

const WINDOW_MS = 10 * MIN;

/** Actions can't write: the counter behind `allowed`. */
export const limit = internalMutation({
  args: { counters: v.array(v.object({ key: v.string(), limit: v.number() })), windowMs: v.number() },
  handler: (ctx, a) => tryHits(ctx, a.counters, a.windowMs),
});

/** False once the caller used up `name`: per account, else per device (as many as an account) and per IP (lib/rateLimit.ts countersOf). */
export async function allowed(ctx: ActionCtx, name: string, guestToken: string | undefined, perUser: number, perIp: number, windowMs = WINDOW_MS): Promise<boolean> {
  const counters = await countersOf(await caller(ctx), name, guestToken, perUser, perUser, perIp);
  return ctx.runMutation(internal.transit.limit, { counters, windowMs });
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
  if (!published || now - published.at > (published.until === null ? MIN : 10 * MIN)) {
    published = { until: publishedUntil(await motis<unknown>('/timetable_metrics.json'), TZ), at: now };
  }
  return published.until;
}

/** Every trip of a plan, street-only ones first; null when the planner gives no answer. */
async function trips(path: string) {
  const res = await motis<{ direct?: Itinerary[]; itineraries?: Itinerary[] }>(path);
  return res && [...(res.direct ?? []), ...(res.itineraries ?? [])];
}

/**
 * The answer behind `home`, shared with the night reminder (convex/homeReminders.ts) so both always agree.
 * Never throws; logs reasons only, never positions.
 */
export async function homeAnswer(from: LatLng, home: LatLng, after: number): Promise<HomeAnswer> {
  const now = Date.now();
  if (!inArea(from) || !inArea(home) || !Number.isFinite(after)) return { kind: 'unknown' };
  const start = Math.max(after, now - 5 * MIN);
  if (start > now + 400 * DAY) return { kind: 'unknown' };
  const walk = nextDoor(from, home);
  if (walk) return walk;
  try {
    // In parallel: the metrics are usually cached, and the plan answer is wasted only beyond the published range.
    const [until, found] = await Promise.all([
      publishedEnd(now),
      trips(planUrl(from, home, start, TZ)),
    ]);
    if (until !== null && unpublished(start, until, TZ)) return { kind: 'unpublished', until };
    return found ? pickHome(found, start, TZ) : { kind: 'unknown' };
  } catch (e) {
    // Never fail the page over the way home. Logs the reason only, never the positions.
    console.error('transit home failed', (e as Error).message);
    return { kind: 'unknown' };
  }
}

/**
 * The way home for a chosen moment ("Jetzt", "Zum Ende", a picked time), also behind reminders set for one.
 * Never throws. `down` when the planner is off, slow or answers an error: that is no answer, a train may well run.
 */
export async function wayAnswer(from: LatLng, home: LatLng, at: number): Promise<WayAnswer> {
  const now = Date.now();
  if (!inArea(from) || !inArea(home) || !Number.isFinite(at) || at > now + 400 * DAY) return { kind: 'none' };
  const walk = nextDoor(from, home);
  if (walk) return walk;
  const w = wayWindow(at, now, TZ);
  try {
    const [until, found] = await Promise.all([
      publishedEnd(now),
      trips(planUrl(from, home, w.since, TZ, w.until)),
    ]);
    if (until !== null && unpublished(w.at, until, TZ)) return { kind: 'unpublished', until };
    return found ? pickWay(found, w) : { kind: 'down' };
  } catch (e) {
    console.error('transit way failed', (e as Error).message);
    return { kind: 'down' };
  }
}

/**
 * The way home from a venue for the moment `at`: the first connection at or after it, the night's last one, and the
 * last one before it when nothing runs after. Shares `home`'s budget; a limited call answers `down`, like a planner that is off.
 */
export const way = action({
  args: { from: latLng, home: latLng, at: v.number(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { from, home, at, guestToken }): Promise<WayAnswer> =>
    (await allowed(ctx, 'transitHome', guestToken, 100, 1500)) ? wayAnswer(from, home, at) : { kind: 'down' },
});

/** Last connection from a venue to the home stop, leaving no earlier than `after` (the event's end, or now). Older builds, and the plan cards' one line. */
export const home = action({
  args: { from: latLng, home: latLng, after: v.number(), guestToken: v.optional(v.string()) },
  // A page asks once per 5 minutes (src/hooks/use-home.ts): 100 is a lot of pages.
  handler: async (ctx, { from, home, after, guestToken }): Promise<HomeAnswer> =>
    (await allowed(ctx, 'transitHome', guestToken, 100, 1500)) ? homeAnswer(from, home, after) : { kind: 'unknown' },
});

/** Home picker search: addresses, stops and places. Name, town and position only, never MOTIS ids (they change per import). */
export const search = action({
  // `near`: the event or place the sheet was opened from, else the city (older builds send none: no lean).
  // `only`: an address field asks for streets and houses alone (since 1.51; older builds send none and get everything).
  args: { text: v.string(), near: v.optional(latLng), guestToken: v.optional(v.string()), only: v.optional(v.literal('address')) },
  handler: async (ctx, { text, near, guestToken, only }): Promise<Spot[]> => {
    const q = text.trim();
    if (q.length < 2 || q.length > 80 || !(await allowed(ctx, 'transitGeo', guestToken, 60, 1000))) return [];
    const res = await motis<GeoHit[]>(geocodeUrl(q, near && inArea(near) ? near : undefined, only));
    return toSpots(res ?? []);
  },
});

/** "Mein Standort verwenden": the nearest address to a position, to name it. The position itself isn't stored or logged. */
export const here = action({
  args: { at: latLng, guestToken: v.optional(v.string()) },
  handler: async (ctx, { at, guestToken }): Promise<Spot | null> => {
    if (!inArea(at) || !(await allowed(ctx, 'transitGeo', guestToken, 60, 1000))) return null;
    const res = await motis<GeoHit[]>(`/api/v1/reverse-geocode?${new URLSearchParams({ place: `${at.lat},${at.lng}`, type: 'ADDRESS' })}`);
    const spot = toSpots(res ?? [], 1)[0];
    // Name from the address, position from the phone: the person is exactly where they are.
    return spot ? { ...spot, lat: at.lat, lng: at.lng } : null;
  },
});

/** A leg worth asking MOTIS about: both ends in the timetable's area, arriving from an hour ago to 400 days ahead. */
const legArgsOk = (from: LatLng, to: LatLng, arriveBy: number, now: number) =>
  inArea(from) && inArea(to) && Number.isFinite(arriveBy) && arriveBy >= now - HOUR && arriveBy <= now + 400 * DAY;

/** One leg of an evening: from the previous stop to the next, arriving by `arriveBy`. Positions are venues, never logged. */
export const leg = action({
  args: { from: latLng, to: latLng, arriveBy: v.number(), mode, guestToken: v.optional(v.string()) },
  // An evening has up to 3 legs, re-asked every 5 minutes and on each mode switch (src/hooks/use-legs.ts).
  handler: async (ctx, { from, to, arriveBy, mode, guestToken }): Promise<LegAnswer> => {
    const now = Date.now();
    if (!legArgsOk(from, to, arriveBy, now)) return { kind: 'unknown' };
    if (!(await allowed(ctx, 'transitLeg', guestToken, 150, 2000))) return { kind: 'unknown' };
    const res = await motis<PlanAnswer>(legUrl(from, to, arriveBy, mode));
    return res ? pickLeg(res, arriveBy, mode) : { kind: 'unknown' };
  },
});

/**
 * Every way between two stops at once (walk, transit, car), for the leg's mode switch: one rate-limit hit, three plans.
 * `leaveAfter`: the stop before ends then, so no answer leaves earlier; one that can't make `arriveBy` arrives late.
 * A transit answer that is a walk (MOTIS: walking is as quick) comes back as 'none': the walk is its own option.
 * Replaces `leg` for new builds; `leg` stays for older ones (docs/tech/RELEASE.md).
 */
export const legOptions = action({
  args: { from: latLng, to: latLng, arriveBy: v.number(), leaveAfter: v.optional(v.number()), guestToken: v.optional(v.string()) },
  handler: async (ctx, { from, to, arriveBy, leaveAfter, guestToken }): Promise<Record<Mode, LegAnswer>> => {
    const unknown = { walk: { kind: 'unknown' }, transit: { kind: 'unknown' }, car: { kind: 'unknown' } } as const;
    const now = Date.now();
    const after = leaveAfter != null && Number.isFinite(leaveAfter) && leaveAfter <= arriveBy + HOUR ? leaveAfter : undefined;
    if (!legArgsOk(from, to, arriveBy, now)) return unknown;
    // Three plans per ask, so the same budget as `leg` in calls (an evening: up to 3 legs, re-asked every 5 minutes).
    if (!(await allowed(ctx, 'transitLeg', guestToken, 150, 2000))) return unknown;
    const modes = ['walk', 'transit', 'car'] as const;
    const answers = await Promise.all(
      modes.map(async (mode): Promise<LegAnswer> => {
        const res = await motis<PlanAnswer>(legUrl(from, to, arriveBy, mode, after));
        const a = res ? pickLeg(res, arriveBy, mode, after) : ({ kind: 'unknown' } as const);
        return a.kind === 'ok' && a.mode !== mode ? { kind: 'none' } : a;
      }),
    );
    return { walk: answers[0], transit: answers[1], car: answers[2] };
  },
});
