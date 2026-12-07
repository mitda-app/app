import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import { dealAgeMin } from './age.ts';
import { dealCap, guestLimit } from './redeem.ts';
import { feedWindow, fromWallClock, hhmm, localDate, MIN, NIGHT_CUT_H, nightOf, wallClock } from './time.ts';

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
  const deals = await activeDeals(ctx, placeId);
  return deals.sort((a, b) => Number(dated(a)) - Number(dated(b)) || b._creationTime - a._creationTime)[0] ?? null;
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
  const deals = await activeDeals(ctx, placeId);
  return pickDeal(deals, ms, tz) ?? deals.filter((d) => dealPhase(d, ms, tz) === null).sort(byPriority)[0] ?? null;
}

/**
 * The day a deal counts `ms` to, or null outside its hours. The hours after midnight belong to the evening before: in a
 * window that wraps ("20:00"–"02:00"), and for a deal without an end, which runs to the end of the night (06:00) like
 * everything else here. A deal without a start begins where the night before ends.
 */
function dealDay(deal: DealWindow, ms: number, tz: string) {
  const w = wallClock(ms, tz);
  const at = hhmm(w.h * 60 + w.min);
  const { validFromTime: from, validToTime: to } = deal;
  let early: boolean;
  if (from && to) {
    const wraps = from > to;
    if (wraps ? at < from && at > to : at < from || at > to) return null;
    early = wraps && at <= to;
  } else {
    early = w.h < NIGHT_CUT_H;
    if (from && !early && at < from) return null;
    if (to && (early || at > to)) return null;
  }
  const noon = fromWallClock(w.y, w.m, w.d - (early ? 1 : 0), 12, tz);
  return { date: localDate(noon, tz), weekday: wallClock(noon, tz).weekday };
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
export function publicDeal(deal: Doc<'deals'>, place?: Pick<Doc<'places'>, 'bookingUrl' | 'phone'> | null) {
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
    cap: dealCap(deal) ?? null, // the box says "3 heute frei" in the cap's period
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
  };
}
