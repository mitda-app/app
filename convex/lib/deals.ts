import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import { dealAgeMin } from './age.ts';
import { dealCap, guestLimit } from './redeem.ts';
import { hhmm, wallClock } from './time.ts';

export function activeDeal(ctx: QueryCtx, placeId: Id<'places'>) {
  return ctx.db
    .query('deals')
    .withIndex('by_place_status', (q) => q.eq('placeId', placeId).eq('status', 'active'))
    .first();
}

/** The place's active deal if it is valid at `ms`, else null: what a card at that time shows. */
export async function dealAt(ctx: QueryCtx, placeId: Id<'places'>, ms: number, tz: string) {
  const deal = await activeDeal(ctx, placeId);
  return deal && dealValidAt(deal, ms, tz) ? deal : null;
}

export function dealValidAt(deal: Doc<'deals'>, ms: number, tz: string) {
  if (deal.validFromDate && ms < deal.validFromDate) return false;
  if (deal.validToDate && ms > deal.validToDate) return false;
  const w = wallClock(ms, tz);
  if (deal.validWeekdays.length && !deal.validWeekdays.includes(w.weekday)) return false;
  const at = hhmm(w.h * 60 + w.min);
  const from = deal.validFromTime ?? '00:00';
  const to = deal.validToTime ?? '23:59';
  // Ranges past midnight ("20:00"–"02:00") wrap around.
  return from <= to ? at >= from && at <= to : at >= from || at <= to;
}

/** Client shape: tiers sorted ascending, no internal fields. `alcoholFree` is the variant for viewers under `ageMin`. */
export function publicDeal(deal: Doc<'deals'>) {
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
    alcoholFree: d.alcoholFree && { title: d.alcoholFree.title, firstTier: d.alcoholFree.tiers[0] },
  };
}
