// The deal tip on "Heute" and first in the deal form's quick start (docs/tech/MANAGE.md "Deal tip"): the weekday on which
// clearly the least comes through mitda, and a deal for it. Code picks both and no model is asked: the numbers are ours,
// the deal is the Place's own best one or a template the form already has. Nothing starts by itself.
import { v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { audit } from './lib/access';
import { PUBS } from './lib/categories';
import { publicDeal } from './lib/deals';
import { leftAlone } from './lib/profile';
import { CITY_TZ, DAY, hhmm, nightOf } from './lib/time';
import { countsOf, gatePlace, keptLines, learnLine } from './profile';

// The card comes two to five days before the day: once a week by itself, and there is still time to act.
const AHEAD = [2, 5];
const START = 19 * 60;
const LONG = 3 * 60;

const answersOf = (ctx: QueryCtx, placeId: Id<'places'>) =>
  ctx.db
    .query('dealTips')
    .withIndex('by_place', (q) => q.eq('placeId', placeId))
    .order('desc')
    .take(100);

/** From when to when on that day: 19:00 to 22:00, or the first three hours of a Place that opens later. */
function timesOf(place: Doc<'places'>, weekday: number) {
  const day = place.hours?.week[weekday - 1]?.at(-1);
  if (!day) return { start: hhmm(START), end: hhmm(START + LONG) };
  const close = day.to <= day.from ? day.to + 1440 : day.to;
  const from = Math.max(day.from, Math.min(START, close - 60));
  return { start: hhmm(from), end: hhmm(Math.min(from + LONG, close)) };
}

/** Null: nothing to say, and nothing is said about that. `card`: also the one card on "Heute" today, not only the first quick start. */
export const current = query({
  args: { placeId: v.string(), now: v.number() },
  handler: async (ctx, { placeId, now }) => {
    const { place } = await gatePlace(ctx, placeId);
    const { quiet, deals, groups, always } = await countsOf(ctx, place, now);
    if (!quiet) return null;
    const { weekday, bars } = quiet;
    const [kept, answers] = await Promise.all([keptLines(ctx, place._id), answersOf(ctx, place._id)]);
    // A day they want left alone gets no tip, and no other day takes its place: it would not be the quietest.
    if (leftAlone(kept, weekday) || answers.some((a) => a.answer === 'day' && a.weekday === weekday)) return null;
    if (deals.some((d) => d.status !== 'draft' && d.validWeekdays.length > 0 && d.validWeekdays.includes(weekday) && !(d.validToDate && d.validToDate < now))) return null;

    const refused = new Set(answers.filter((a) => a.answer === 'deal').map((a) => a.deal));
    const redeemed = Map.groupBy(groups, (g) => g.dealId);
    const own = deals
      .filter((d) => !d.campaignId && d.status !== 'draft' && !d.review && !refused.has(d._id) && (redeemed.get(d._id)?.length ?? 0) > 0)
      .sort((a, b) => redeemed.get(b._id)!.length - redeemed.get(a._id)!.length)[0];
    const templates = place.categories.includes('club') ? ['entry', 'shots'] : place.categories.some((c) => PUBS.includes(c)) ? ['stairs', 'snack', 'shots'] : ['stairs', 'snack'];
    const deal = own?._id ?? templates.find((k) => !refused.has(k));
    if (!deal) return null;
    const learned = kept.find((k) => k.key.startsWith('size:') && !k.deleted && !k.own);
    const tier = own && publicDeal(own).tiers[0];
    const today = (new Date(nightOf(now, CITY_TZ)).getUTCDay() + 6) % 7;
    const days = (weekday - 1 - today + 7) % 7;
    return {
      ...{ placeId: place._id, placeName: place.name, weekday, bars, deal: deal as string, ...timesOf(place, weekday) },
      size: learned ? +learned.key.slice(5) : (tier?.minGroupSize ?? null),
      taught: !!learned,
      groups: always, // whether groups were counted too, or only scans and views (convex/profile.ts `countsOf`)
      from: own && tier ? { title: own.title, perk: tier.perk, weekdays: own.validWeekdays, most: redeemed.size > 1 } : null,
      card: days >= AHEAD[0] && days <= AHEAD[1] && !answers.some((a) => a._creationTime > now - 7 * DAY),
    };
  },
});

/**
 * What became of a tip. 'day': that weekday is left alone from now on. 'deal': another one next time. 'taken': with the
 * smallest group it was saved with; another size than ours is where the next one starts.
 */
export const answer = mutation({
  args: { placeId: v.string(), weekday: v.number(), deal: v.string(), answer: v.union(v.literal('taken'), v.literal('day'), v.literal('deal')), size: v.optional(v.number()), offered: v.optional(v.number()) },
  handler: async (ctx, { placeId, weekday, deal, answer, size, offered }) => {
    const access = await gatePlace(ctx, placeId);
    const { place, user } = access;
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return null;
    const id = await ctx.db.insert('dealTips', { placeId: place._id, weekday, deal: deal.slice(0, 64), answer, size, by: user._id });
    if (answer === 'taken' && size && Number.isInteger(size) && size !== offered) await learnLine(ctx, place._id, `size:${size}`);
    await audit(ctx, access, 'place.dealTip', { organizerId: place.organizerId, target: place._id, detail: `${weekday} ${deal} ${answer}` });
    return id;
  },
});

/** "Zurück" in the toast after a no: the tip is there again. */
export const undo = mutation({
  args: { placeId: v.string(), answerId: v.id('dealTips') },
  handler: async (ctx, { placeId, answerId }) => {
    const { place } = await gatePlace(ctx, placeId);
    const row = await ctx.db.get(answerId);
    if (row?.placeId === place._id) await ctx.db.delete(answerId);
  },
});
