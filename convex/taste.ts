// What the feed ranking learns from the signed-in person's own behaviour (docs/tech/RANKING.md): `Viewer.taste`,
// `follows` and `seen` of convex/lib/rank.ts. Only ever the caller's own data.

import type { Id } from './_generated/dataModel';
import { query, type QueryCtx } from './_generated/server';
import { authUserId } from './lib/access';
import { followedIds } from './follows';
import { listsOf } from './lists';
import { tasteOf, traitsOf, type TasteSignal } from './lib/taste';
import { activated } from './lib/redeem';

const SAVED_MAX = 200; // shortcut: the first 200 saved items across all lists count; keep a per-user taste row once people save more
const PLANS_MAX = 30; // shortcut: the 30 newest plans made or voted in; same upgrade
const REDEEMED_MAX = 20; // shortcut: the 20 newest redemptions; same upgrade

/** Null for guests. `seen` holds `seenKey`s: the series of a repeating event, else the event's or place's id. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    return userId ? tasteFor(ctx, userId) : null;
  },
});

/** What `mine` answers, for one account: also what "Meine Daten" lists as learned about the person (convex/myData.ts). */
export async function tasteFor(ctx: QueryCtx, userId: Id<'users'>) {
  {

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
    // The same signals for what the thing is like (`traitsOf`): cheap, outdoors, a tag, a town.
    const traits: TasteSignal[] = [];
    // The places they did something with, and what people who like those like too (`places.also`).
    const liked = new Set<string>();
    const also = new Set<string>();
    // What resembles them (`places.like`, convex/embed.ts): id → the name of the place it resembles.
    const like: Record<string, string> = {};
    const seen = new Set<string>();
    const event = async (raw: string, signal: TasteSignal['signal'] | null, at?: number) => {
      const id = ctx.db.normalizeId('events', raw);
      const doc = id && (await ctx.db.get(id));
      if (!doc) return;
      seen.add(doc.seriesId ?? doc._id);
      if (signal) signals.push({ signal, categories: doc.categories, at });
      if (signal) traits.push({ signal, categories: traitsOf(doc), at });
    };
    const place = async (raw: string, signal: TasteSignal['signal'], saved = false, at?: number) => {
      const id = ctx.db.normalizeId('places', raw);
      const doc = id && (await ctx.db.get(id));
      if (!doc) return;
      if (saved) seen.add(doc._id);
      signals.push({ signal, categories: doc.categories, at });
      traits.push({ signal, categories: traitsOf(doc), at });
      liked.add(doc._id);
      for (const id of doc.also ?? []) also.add(id);
      for (const id of doc.like ?? []) like[id] ??= doc.name;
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
      ...made.flatMap((plan) => plan.eventIds.map((id) => event(id, 'plan', plan._creationTime))),
      ...joined.flatMap((plan) => plan.eventIds.map((id) => event(id, picked.has(`${plan._id}:${id}`) ? 'vote' : null, plan._creationTime))),
      // Places as options (docs/tech/SHARING.md "Places in a plan"): the same signals, for the place's categories.
      ...made.flatMap((plan) => (plan.placeIds ?? []).map((id) => place(id, 'plan', true, plan._creationTime))),
      ...joined.flatMap((plan) => (plan.placeIds ?? []).filter((id) => picked.has(`${plan._id}:${id}`)).map((id) => place(id, 'vote', true, plan._creationTime))),
      ...redeemed.filter(activated).map((r) => place(r.placeId, 'redeem', false, r._creationTime)),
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
      if (docs[i]) signals.push({ signal: rating, categories: docs[i].categories, at: visit._creationTime });
      if (docs[i]) traits.push({ signal: rating, categories: traitsOf(docs[i]), at: visit._creationTime });
      const key = visit.eventId ? visit.seriesId : visit.placeId;
      if (rating === 'super' && key) again.push(key);
    });
    for (const key of again) seen.delete(key);

    for (const id of liked) delete like[id];
    // The clock only ages what they did (`TASTE_HALF_LIFE`, months): an answer a few hours old is as good as a new one.
    const now = Date.now();
    return { taste: tasteOf(signals, now), traits: tasteOf(traits, now), also: [...also].filter((id) => !liked.has(id)), like, follows: [...follows] as string[], seen: [...seen], again };
  }
}
