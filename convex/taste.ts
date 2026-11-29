// What the feed ranking learns from the signed-in person's own behaviour (docs/tech/RANKING.md): `Viewer.taste`,
// `follows` and `seen` of convex/lib/rank.ts. Only ever the caller's own data.

import { query } from './_generated/server';
import { authUserId } from './lib/access';
import { followedIds } from './follows';
import { listsOf } from './lists';
import { tasteOf, type TasteSignal } from './lib/taste';
import { activated } from './lib/redeem';

const SAVED_MAX = 200; // shortcut: the first 200 saved items across all lists count; keep a per-user taste row once people save more
const PLANS_MAX = 30; // shortcut: the 30 newest plans made or voted in; same upgrade
const REDEEMED_MAX = 20; // shortcut: the 20 newest redemptions; same upgrade

/** Null for guests. `seen` holds `seenKey`s: the series of a repeating event, else the event's or place's id. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    if (!userId) return null;

    const [lists, made, votes, redeemed, follows] = await Promise.all([
      listsOf(ctx, userId),
      ctx.db
        .query('plans')
        .withIndex('by_creator', (q) => q.eq('creatorId', userId))
        .order('desc')
        .take(PLANS_MAX),
      ctx.db
        .query('votes')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .order('desc')
        .take(60), // shortcut: like plans.mine; several rows per plan
      ctx.db
        .query('redemptions')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .order('desc')
        .take(REDEEMED_MAX),
      followedIds(ctx, userId),
    ]);

    const signals: TasteSignal[] = [];
    const seen = new Set<string>();
    const event = async (raw: string, signal: TasteSignal['signal'] | null) => {
      const id = ctx.db.normalizeId('events', raw);
      const doc = id && (await ctx.db.get(id));
      if (!doc) return;
      seen.add(doc.seriesId ?? doc._id);
      if (signal) signals.push({ signal, categories: doc.categories });
    };
    const place = async (raw: string, signal: TasteSignal['signal'], saved = false) => {
      const id = ctx.db.normalizeId('places', raw);
      const doc = id && (await ctx.db.get(id));
      if (!doc) return;
      if (saved) seen.add(doc._id);
      signals.push({ signal, categories: doc.categories });
    };

    // The same thing in two lists is one save.
    const saved = [...new Map(lists.flatMap((l) => l.items).map((item) => [item.id, item])).values()].slice(0, SAVED_MAX);
    const madeIds = new Set(made.map((p) => p._id));
    const joinedIds = [...new Set(votes.map((vote) => vote.planId))].filter((id) => !madeIds.has(id)).slice(0, PLANS_MAX - made.length);
    const joined = (await Promise.all(joinedIds.map((id) => ctx.db.get(id)))).filter((p) => p !== null);
    // In someone else's plan only the options they picked say something about them; all of it is seen.
    const picked = new Set(votes.map((vote) => `${vote.planId}:${vote.eventId ?? vote.placeId}`));

    await Promise.all([
      ...saved.map((item) => (item.kind === 'event' ? event(item.id, 'save') : place(item.id, 'save', true))),
      ...made.flatMap((plan) => plan.eventIds.map((id) => event(id, 'plan'))),
      ...joined.flatMap((plan) => plan.eventIds.map((id) => event(id, picked.has(`${plan._id}:${id}`) ? 'vote' : null))),
      // Places as options (docs/tech/SHARING.md "Places in a plan"): the same signals, for the place's categories.
      ...made.flatMap((plan) => (plan.placeIds ?? []).map((id) => place(id, 'plan', true))),
      ...joined.flatMap((plan) => (plan.placeIds ?? []).filter((id) => picked.has(`${plan._id}:${id}`)).map((id) => place(id, 'vote', true))),
      ...redeemed.filter(activated).map((r) => place(r.placeId, 'redeem')),
      // A followed organizer has no categories: its id is no place's, so `place` skips it.
      ...[...follows].map((id) => place(id, 'follow')),
    ]);

    // "Wie war's?" (docs/tech/VISITS.md): "War super" counts like a redemption and may come up again (`again` lifts the
    // seen penalty, also the device's own); "Nicht meins" counts against the item's categories.
    // shortcut: the 50 newest nights; same upgrade as above
    const visits = await ctx.db
      .query('visits')
      .withIndex('by_user_day', (q) => q.eq('userId', userId))
      .order('desc')
      .take(50);
    const rated = visits.flatMap((visit) => (visit.rating === 'super' || visit.rating === 'no' ? [{ visit, rating: visit.rating }] : []));
    const docs = await Promise.all(rated.map(({ visit }) => (visit.eventId ? ctx.db.get(visit.eventId) : visit.placeId ? ctx.db.get(visit.placeId) : null)));
    const again: string[] = [];
    rated.forEach(({ visit, rating }, i) => {
      if (docs[i]) signals.push({ signal: rating, categories: docs[i].categories });
      const key = visit.eventId ? visit.seriesId : visit.placeId;
      if (rating === 'super' && key) again.push(key);
    });
    for (const key of again) seen.delete(key);

    return { taste: tasteOf(signals), follows: [...follows] as string[], seen: [...seen], again };
  },
});
