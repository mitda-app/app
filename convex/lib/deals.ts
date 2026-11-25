import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import { wallClock } from './time';

export function activeDeal(ctx: QueryCtx, placeId: Id<'places'>) {
  return ctx.db
    .query('deals')
    .withIndex('by_place_status', (q) => q.eq('placeId', placeId).eq('status', 'active'))
    .first();
}

export function dealValidAt(deal: Doc<'deals'>, ms: number, tz: string) {
  if (deal.validFromDate && ms < deal.validFromDate) return false;
  if (deal.validToDate && ms > deal.validToDate) return false;
  const w = wallClock(ms, tz);
  if (deal.validWeekdays.length && !deal.validWeekdays.includes(w.weekday)) return false;
  const hhmm = `${String(w.h).padStart(2, '0')}:${String(w.min).padStart(2, '0')}`;
  const from = deal.validFromTime ?? '00:00';
  const to = deal.validToTime ?? '23:59';
  // Ranges past midnight ("20:00"–"02:00") wrap around.
  return from <= to ? hhmm >= from && hhmm <= to : hhmm >= from || hhmm <= to;
}

/** Client shape: tiers sorted ascending, no internal fields. */
export function publicDeal(deal: Doc<'deals'>) {
  return {
    title: deal.title,
    description: deal.description ?? null,
    validWeekdays: deal.validWeekdays,
    validFromTime: deal.validFromTime ?? null,
    validToTime: deal.validToTime ?? null,
    requiresAge18: deal.requiresAge18,
    tiers: [...deal.tiers]
      .sort((a, b) => a.minGroupSize - b.minGroupSize)
      .map((t) => ({ minGroupSize: t.minGroupSize, perk: t.perk, price: t.price ?? null, regularPrice: t.regularPrice ?? null })),
  };
}
