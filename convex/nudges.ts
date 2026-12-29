// The nudges to a Place's people (docs/tech/MANAGE.md "Nudges"): once a morning at most one true thing, two a week at
// most. A push and a row in the activity list, never a mail; "Tipps für deinen Place" in Einstellungen switches them
// off per person, the flag `placeTips` for everybody. The rules: lib/nudges.ts.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, type MutationCtx, type QueryCtx } from './_generated/server';
import { flagOn } from './flags';
import { gateManager } from './lib/access';
import { langOf, notifyUser, wants, type Lang, type Notice } from './lib/notify';
import { freeEvening, keepSent, monthLine, pickNudge, restAgain, resting, type Nudge } from './lib/nudges';
import { monthOf } from './lib/recap';
import { counted } from './lib/redeem';
import { CITY_TZ, DAY, nightOf, wallClock } from './lib/time';

const BATCH = 20;
const ROWS = 2000; // shortcut: a Place's newest redemptions of the last weeks; a daily rollup past that (as convex/recap.ts)

/** "Nicht jetzt" on "Heute": the tip rests for the whole team, here and as a push. True when it will not come back. */
export const later = mutation({
  args: { organizerId: v.string(), tip: v.union(v.literal('repeat'), v.literal('gap')) },
  returns: v.boolean(),
  handler: async (ctx, { organizerId, tip }) => {
    const { organizer } = await gateManager(ctx, organizerId);
    const { sent, rests } = organizer.nudges ?? { sent: [], rests: {} };
    const next = restAgain(rests[tip], Date.now());
    await ctx.db.patch(organizer._id, { nudges: { sent, rests: { ...rests, [tip]: next } } });
    return next.times >= 2;
  },
});

const weekday = (ms: number, tz: string, lang: Lang) => new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: tz }).format(ms);
const groups = (n: number, lang: Lang) => (lang === 'en' ? `${n} group${n === 1 ? '' : 's'}` : `${n} Gruppe${n === 1 ? '' : 'n'}`);

/** Tells every owner and manager who wants tips, each in their language, and remembers it for the week's limit. */
async function send(ctx: MutationCtx, o: Doc<'organizers'>, kind: Nudge, now: number, words: (lang: Lang) => Pick<Notice, 'title' | 'detail'> = () => ({})) {
  const members = await ctx.db.query('memberships').withIndex('by_organizer', (q) => q.eq('organizerId', o._id)).take(200); // a team's cap (lib/team.ts)
  for (const m of members) {
    const user = m.role === 'staff' ? null : await ctx.db.get(m.userId);
    if (user && !user.bannedAt && wants(user, 'tips')) await notifyUser(ctx, user._id, { kind: `tip.${kind}`, ...words(langOf(user.lang)) }, o._id);
  }
  await ctx.db.patch(o._id, { nudges: { sent: keepSent(o.nudges?.sent ?? [], { kind, at: now }), rests: o.nudges?.rests ?? {} } });
}

/** The very first group that counted, told the moment it is there (redemptions.activate). */
export async function firstGroup(ctx: MutationCtx, r: Doc<'redemptions'>) {
  if (!r.organizerId || r.trial) return;
  const o = await ctx.db.get(r.organizerId);
  if (!o || o.isHouse || o.nudges?.sent.some((s) => s.kind === 'first') || !(await flagOn(ctx, 'placeTips'))) return;
  const before = await ctx.db
    .query('redemptions')
    .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
    .filter((q) => q.neq(q.field('_id'), r._id))
    .filter((q) => q.neq(q.field('activatedAt'), undefined))
    .filter((q) => q.eq(q.field('trial'), undefined))
    .first();
  if (!before) await send(ctx, o, 'first', Date.now());
}

/** A Place whose sign was made and that nobody ever scanned, two weeks into its life. */
async function unseenSign(ctx: QueryCtx, organizerId: Id<'organizers'>, now: number) {
  const places = await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).take(50);
  for (const p of places) {
    if (!p.signCode || p.binnedAt || p.status !== 'published' || p._creationTime > now - 14 * DAY) continue;
    if (!(await ctx.db.query('signScans').withIndex('by_place_day', (q) => q.eq('placeId', p._id)).first())) return true;
  }
  return false;
}

async function nudge(ctx: MutationCtx, o: Doc<'organizers'>, now: number) {
  const tz = (await ctx.db.get(o.cityId))?.timezone ?? CITY_TZ;
  const events = (from: number, to: number) =>
    ctx.db
      .query('events')
      .withIndex('by_organizer_start', (q) => q.eq('organizerId', o._id).gte('startsAt', from).lt('startsAt', to))
      .filter((q) => q.eq(q.field('binnedAt'), undefined))
      .take(200);
  const [past, upcoming, rows, statements] = await Promise.all([
    events(now - 28 * DAY, now),
    events(now, now + 9 * DAY),
    ctx.db.query('redemptions').withIndex('by_organizer', (q) => q.eq('organizerId', o._id).gt('_creationTime', now - 33 * DAY)).order('desc').take(ROWS),
    ctx.db.query('statements').withIndex('by_organizer_month', (q) => q.eq('organizerId', o._id)).order('desc').take(24),
  ]);
  const monthAt = (ms: number) => monthOf(nightOf(ms, tz));
  const real = rows.filter(counted);
  const yesterday = nightOf(now - DAY, tz);
  const night = real.filter((r) => r.day === yesterday);
  const month = real.filter((r) => monthOf(r.day) === monthAt(now)).length;
  const best = Math.max(0, ...statements.map((s) => s.groups));
  const free = resting(o.nudges?.rests.repeat, now) ? null : freeEvening(past, upcoming, now, tz);
  const kind = pickNudge(o.nudges?.sent ?? [], { weekday: wallClock(now, tz).weekday, month: monthAt(now), monthAt, last: night.length, groups: month, best, repeat: !!free, sign: await unseenSign(ctx, o._id, now) }, now);
  if (!kind) return;
  const people = night.reduce((n, r) => n + r.groupSize, 0);
  await send(ctx, o, kind, now, (lang) =>
    kind === 'repeat'
      ? { title: free!.event.title, detail: weekday(free!.startsAt, tz, lang) }
      : kind === 'morning'
        ? { detail: lang === 'en' ? `${groups(night.length, lang)}, ${people} people` : `${groups(night.length, lang)}, ${people} Leute` }
        : kind === 'near'
          ? { detail: groups(monthLine(month, 0, best)!.count, lang) }
          : {},
  );
}

/** Daily, late in the morning (convex/crons.ts): a batch of Places per run, each scheduling the next. */
export const tick = internalMutation({
  args: { cursor: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { cursor }) => {
    if (!(await flagOn(ctx, 'placeTips'))) return null;
    const now = Date.now();
    const page = await ctx.db.query('organizers').paginate({ cursor: cursor ?? null, numItems: BATCH });
    for (const o of page.page) if (o.status === 'active' && !o.isHouse) await nudge(ctx, o, now);
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.nudges.tick, { cursor: page.continueCursor });
    return null;
  },
});
