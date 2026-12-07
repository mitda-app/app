// "Bin daheim" (2026-12-01, docs/tech/SOCIAL.md): one fact for the night, told to the people you were out with
// tonight: your rounds (a quick message, convex/rounds.ts) and the crew you were out with (crewHome, convex/crew.ts).
// Positive only: it says who got home and when, never where, and nobody is ever shown as not home yet.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { crewOf, crewWith, homeRow } from './crew';
import { optionalUser, requireUser } from './lib/access';
import { pushTo } from './lib/notify';
import { tryHit } from './lib/rateLimit';
import { firstName } from './lib/social';
import { CITY_TZ, DAY, HOUR, nightOf } from './lib/time';
import { homeRounds, roundUrl, tell } from './rounds';

/** Everyone `me` was out with tonight, once each (someone in a round and in the crew is told once). */
async function tonightOf(ctx: QueryCtx, me: Doc<'users'>, now: number) {
  // Home counts for the night until 10:00 (nights end at 06:00 elsewhere): a club night gets people home after sunrise.
  const day = nightOf(now - 4 * HOUR, CITY_TZ);
  const [rounds, crew, home] = await Promise.all([homeRounds(ctx, me, now), crewWith(ctx, me, day), homeRow(ctx, me._id, day)]);
  const ids = [...new Set<Id<'users'>>([...rounds.flatMap((r) => r.others), ...crew])];
  return { day, rounds, ids, said: !!home || rounds.some((r) => r.said) };
}

const namesOf = async (ctx: QueryCtx, ids: Id<'users'>[]) => (await Promise.all(ids.map(async (id) => firstName((await ctx.db.get(id))?.name)))).filter(Boolean);

/**
 * Who would hear "Bin daheim" now, by first name, and whether it was said tonight: the arrival notification's text
 * (src/live/home-nudge.tsx). Null for guests. `now`: the client's clock.
 */
export const who = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const me = await optionalUser(ctx);
    if (!me) return null;
    const night = await tonightOf(ctx, me, now);
    return { names: await namesOf(ctx, night.ids), said: night.said };
  },
});

/**
 * "Bin daheim": a quick message in each round tonight and a crewHome row, then one push to everyone who was out with
 * me. Saying it again tells nobody twice. Returns who knows, by first name (the toast; none: share it in WhatsApp).
 */
export const say = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const now = Date.now();
    const night = await tonightOf(ctx, me, now);
    await Promise.all(night.rounds.map((r) => tell(ctx, me, r.round, r.event, 'home', false)));
    if (!(await homeRow(ctx, me._id, night.day))) await ctx.db.insert('crewHome', { userId: me._id, day: night.day, at: now });
    if (night.ids.length && (await tryHit(ctx, `home:${me._id}:${night.day}`, 1, DAY))) {
      await pushTo(ctx, night.ids, `${firstName(me.name) || 'Jemand'} ist daheim`, 'Gut heimgekommen. Gute Nacht.', night.rounds.length === 1 ? roundUrl(night.rounds[0].round) : '/plans');
      // The crew's widgets: someone home is no longer out.
      const crew = await crewOf(ctx, me);
      if (crew.length) await ctx.scheduler.runAfter(0, internal.crew.pushWidget, { userIds: crew.map((u) => u._id) });
    }
    return { names: await namesOf(ctx, night.ids) };
  },
});
