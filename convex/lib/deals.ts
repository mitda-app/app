import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import { dealAgeMin } from './age.ts';
import { dealBlock, dealCap, guestLimit } from './redeem.ts';
import { feedWindow, localDate, MIN, NIGHT_CUT_H, nightOf, wallClock } from './time.ts';

/** When a deal runs. Dates may arrive as null (the client's copy of `publicDeal`). */
export type DealWindow = {
  validWeekdays: number[];
  validFromTime?: string | null;
  validToTime?: string | null;
  validFromDate?: number | null;
  validToDate?: number | null;
};

// Far above what a place runs at once.
const PER_PLACE = 20;

/** Every active deal of a place. */
export function activeDeals(ctx: QueryCtx, placeId: Id<'places'>) {
  return ctx.db
    .query('deals')
    .withIndex('by_place_status', (q) => q.eq('placeId', placeId).eq('status', 'active'))
    .take(PER_PLACE);
}

const dated = (d: DealWindow) => d.validFromDate != null || d.validToDate != null;
// The tie rule (owner brief 1.45): a deal with dates ("Deal für heute") is the more specific one and beats a standing deal; then the newer one.
const byPriority = <T extends DealWindow & { _creationTime: number }>(a: T, b: T) => Number(dated(b)) - Number(dated(a)) || b._creationTime - a._creationTime;

/** Of a place's active deals, the one guests get at `ms`: valid then, by the tie rule. null when none is. */
export function pickDeal<T extends DealWindow & { _creationTime: number }>(deals: readonly T[], ms: number, tz: string): T | null {
  return deals.filter((d) => dealValidAt(d, ms, tz)).sort(byPriority)[0] ?? null;
}

/**
 * A place's deal for a card that has no time of its own (a place in a list or the Drop): a standing deal before a dated
 * one (that one may not have begun), then the newer. With a time at hand use `dealAt`.
 */
export async function activeDeal(ctx: QueryCtx, placeId: Id<'places'>) {
  return standingDeal(await activeDeals(ctx, placeId));
}

/** `activeDeal`'s choice from a place's active deals that are already read. */
export function standingDeal<T extends DealWindow & { _creationTime: number }>(deals: readonly T[]): T | null {
  return [...deals].sort((a, b) => Number(dated(a)) - Number(dated(b)) || b._creationTime - a._creationTime)[0] ?? null;
}

/** Active deals by their place, from one read of them all: what `pickDeal` and `standingDeal` choose from. */
export function byPlace<T extends { placeId: string }>(deals: readonly T[]) {
  const out = new Map<string, T[]>();
  for (const d of deals) out.set(d.placeId, [...(out.get(d.placeId) ?? []), d]);
  return out;
}

/** The place's deal that is valid at `ms`, else null: what a card at that time shows. */
export async function dealAt(ctx: QueryCtx, placeId: Id<'places'>, ms: number, tz: string) {
  return pickDeal(await activeDeals(ctx, placeId), ms, tz);
}

/**
 * The deal a place's page shows at `ms`: the one valid then, else one whose dates hold this night (its box says when it
 * opens). Never one that has ended or not begun: the claim would refuse it.
 */
export async function dealOn(ctx: QueryCtx, placeId: Id<'places'>, ms: number, tz: string) {
  return pageDeal(await activeDeals(ctx, placeId), ms, tz);
}

/** `dealOn`'s choice from a place's active deals that are already read. */
export function pageDeal<T extends DealWindow & { _creationTime: number }>(deals: readonly T[], ms: number, tz: string): T | null {
  return pickDeal(deals, ms, tz) ?? deals.filter((d) => dealPhase(d, ms, tz) === null).sort(byPriority)[0] ?? null;
}

const CUT = NIGHT_CUT_H * 60;
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/**
 * The day a deal counts `ms` to, or null outside its hours. A deal's day is the night (06:00 to 06:00, like everything
 * else here): the hours after midnight belong to the evening before, whatever the window ("Di 20:00–02:00" and
 * "Sa 00:30–04:00" both run in that weekday's night). A missing start or end is 06:00, so a deal without an end runs
 * to the end of the night. Only a window across 06:00 itself ("20:00–08:00") reaches into the next night's morning.
 */
function dealDay(deal: DealWindow, ms: number, tz: string) {
  const w = wallClock(ms, tz);
  // Minutes on the night's own clock: 06:00 = 360 … 05:59 = 1799.
  const onNight = (m: number) => (m < CUT ? m + 1440 : m);
  const at = onNight(w.h * 60 + w.min);
  const from = deal.validFromTime ? onNight(minutes(deal.validFromTime)) : CUT;
  const to = deal.validToTime ? (minutes(deal.validToTime) === CUT ? CUT + 1440 : onNight(minutes(deal.validToTime))) : CUT + 1440;
  // The morning after 06:00 of a window that began the night before.
  const morning = from > to && at <= to;
  if (from <= to ? at < from || at > to : at < from && !morning) return null;
  // Calendar arithmetic needs no time zone: one `wallClock` per call, as `dealIn` and `shadowedBy` call this per half hour.
  const day = new Date(Date.UTC(w.y, w.m - 1, w.d - (w.h < NIGHT_CUT_H ? 1 : 0) - (morning ? 1 : 0)));
  return { date: day.toISOString().slice(0, 10), weekday: day.getUTCDay() || 7 };
}

/** Weekday, hours and dates, all city local; the weekday and the date are the night's (`dealDay`). */
export function dealValidAt(deal: DealWindow, ms: number, tz: string) {
  const day = dealDay(deal, ms, tz);
  if (!day) return false;
  if (deal.validWeekdays.length && !deal.validWeekdays.includes(day.weekday)) return false;
  if (deal.validFromDate != null && day.date < localDate(deal.validFromDate, tz)) return false;
  return !(deal.validToDate != null && day.date > localDate(deal.validToDate, tz));
}

/** 'ended' once the night of its last date is over, 'upcoming' before its first; null while its dates hold (or it has none). */
export function dealPhase(deal: DealWindow, ms: number, tz: string): 'ended' | 'upcoming' | null {
  const night = nightOf(ms, tz);
  if (deal.validToDate != null && night > localDate(deal.validToDate, tz)) return 'ended';
  return deal.validFromDate != null && night < localDate(deal.validFromDate, tz) ? 'upcoming' : null;
}

/**
 * For the dashboard: the title of the deal guests get instead of `deal` at some point of the night of `ms` (both are
 * valid then and the other wins the tie rule), or null. `others`: the place's other active deals.
 * shortcut: looks every half hour from `ms` to the end of the night, so an overlap shorter than that can be missed.
 */
export function shadowedBy<T extends DealWindow & { _creationTime: number; title: string }>(deal: T, others: readonly T[], ms: number, tz: string) {
  const end = feedWindow('tonight', ms, tz)[1];
  for (let t = ms; t < end; t += 30 * MIN) {
    const pick = dealValidAt(deal, t, tz) ? pickDeal([deal, ...others], t, tz) : deal;
    if (pick !== deal) return pick!.title;
  }
  return null;
}

/**
 * Client shape: tiers sorted ascending, no internal fields. `alcoholFree` is the variant for viewers under `ageMin`.
 * `place`: where the deal is, for "Reservieren" (a deal with the rule 'reservation' at a Place that set a link or a number).
 */
export function publicDeal(deal: Doc<'deals'>, place?: Pick<Doc<'places'>, 'bookingUrl' | 'phone' | 'dealBlock'> | null) {
  const block = place ? dealBlock(place) : null;
  const sorted = [...deal.tiers].sort((a, b) => a.minGroupSize - b.minGroupSize);
  const freeTiers = sorted.flatMap((t) =>
    t.perkAlcoholFree ? [{ minGroupSize: t.minGroupSize, perk: t.perkAlcoholFree, condition: t.condition ?? null }] : [],
  );
  return {
    _id: deal._id, // the guest redeems with it (convex/redemptions.ts)
    title: deal.title,
    description: deal.description ?? null,
    validWeekdays: deal.validWeekdays,
    validFromTime: deal.validFromTime ?? null,
    validToTime: deal.validToTime ?? null,
    // With the dates the app's own check (src/utils/deal-window.ts) is the server's: no deal shown that the claim refuses.
    validFromDate: deal.validFromDate ?? null,
    validToDate: deal.validToDate ?? null,
    reserve: deal.rules?.includes('reservation') && (place?.bookingUrl || place?.phone) ? { url: place.bookingUrl ?? null, phone: place.phone ?? null } : null,
    ageMin: dealAgeMin(deal) ?? null,
    rules: deal.rules ?? [],
    finePrint: deal.finePrint ?? null,
    perGuest: guestLimit(deal),
    block: block && block.days > 0 ? block : null, // the blocker, for the terms ("danach 14 Tage gesperrt")
    // The box says "3 heute frei" in the cap's period. A campaign's rounds ('ever') go out as `rounds`: builds before
    // 1.86 have no words for that period and say "heute frei" for the count they get from `forDeal`.
    ...(() => {
      const cap = dealCap(deal);
      return cap?.period === 'ever' ? { cap: null, rounds: cap.count } : { cap: cap ?? null, rounds: null };
    })(),
    brand: deal.brand ?? null, // a brand pays for this round: its look, for the deal's poster (docs/tech/CAMPAIGNS.md)
    alcoholFree: deal.titleAlcoholFree && freeTiers.length ? { title: deal.titleAlcoholFree, tiers: freeTiers } : null,
    tiers: sorted.map((t) => ({
      minGroupSize: t.minGroupSize,
      perk: t.perk,
      condition: t.condition ?? null,
      price: t.price ?? null,
      regularPrice: t.regularPrice ?? null,
    })),
  };
}

/** Card teaser: the smallest tier ("ab 4 Personen: …") of the deal and of its alcohol-free variant. */
export function dealTeaser(deal: Doc<'deals'>) {
  const d = publicDeal(deal);
  return {
    _id: d._id, // "Fast weg" is read by the deal the card shows (convex/live.ts)
    title: d.title,
    firstTier: d.tiers[0] ?? null,
    ageMin: d.ageMin,
    // The window, so a card can say "Läuft jetzt" / "Heute ab 21 Uhr" by its own clock (docs/tech/HYPE.md "Live signals").
    validWeekdays: d.validWeekdays,
    validFromTime: d.validFromTime,
    validToTime: d.validToTime,
    validFromDate: d.validFromDate,
    validToDate: d.validToDate,
    alcoholFree: d.alcoholFree && { title: d.alcoholFree.title, firstTier: d.alcoholFree.tiers[0] },
    brand: d.brand, // the hem takes the brand's colour and logo
  };
}
