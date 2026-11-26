// Pure input checks for the venue dashboard (convex/manage.ts). Limits: docs/tech/MANAGE.md.
import { ConvexError } from 'convex/values';

export function text(raw: string, min: number, max: number, code: string) {
  const s = raw.trim().replace(/\s+/g, ' ');
  if (s.length < min || s.length > max) throw new ConvexError(code);
  return s;
}

/** Category / tag lists: trimmed, unique, bounded. */
export function labels(raw: string[], max: number, code: string) {
  const list = [...new Set(raw.map((s) => s.trim()).filter(Boolean))];
  if (list.length > max || list.some((s) => s.length > 40)) throw new ConvexError(code);
  return list;
}

/** Coordinates that were sent must be on the globe (NaN fails too). */
export function checkCoords(lat: number | undefined, lng: number | undefined) {
  if ((lat !== undefined && !(Math.abs(lat) <= 90)) || (lng !== undefined && !(Math.abs(lng) <= 180))) {
    throw new ConvexError('bad coordinates');
  }
}

export function checkPriceLevel(n: number) {
  if (![1, 2, 3].includes(n)) throw new ConvexError('bad price level');
  return n;
}

/** An admin's reason (rejection, hiding): optional, at most 300 chars. */
export function checkReason(raw: string | undefined) {
  const reason = raw?.trim() || undefined;
  if (reason && reason.length > 300) throw new ConvexError('bad reason');
  return reason;
}

const cents = (n: number | undefined) => n === undefined || (Number.isSafeInteger(n) && n >= 0);
const time = (s: string | undefined) => s === undefined || /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export type EventInput = {
  title: string;
  startsAt: number;
  endsAt?: number;
  categories: string[];
  isFree: boolean;
  priceMin?: number;
  priceMax?: number;
  ageMin?: number;
  ageMax?: number;
  ticketUrl?: string;
  solo?: boolean;
};

/** Checked event fields. Optional keys are always present (undefined = unset), so a patch clears them. */
export function checkEvent(e: EventInput) {
  if (!Number.isSafeInteger(e.startsAt)) throw new ConvexError('bad start');
  if (e.endsAt !== undefined && !(Number.isSafeInteger(e.endsAt) && e.endsAt > e.startsAt)) throw new ConvexError('bad end');
  if (!cents(e.priceMin) || !cents(e.priceMax)) throw new ConvexError('bad price');
  if (e.priceMin !== undefined && e.priceMax !== undefined && e.priceMax < e.priceMin) throw new ConvexError('bad price');
  if (e.ageMin !== undefined && !(Number.isInteger(e.ageMin) && e.ageMin >= 0 && e.ageMin <= 21)) throw new ConvexError('bad age');
  if (e.ageMax !== undefined && !(Number.isInteger(e.ageMax) && e.ageMax >= (e.ageMin ?? 0) && e.ageMax <= 99)) throw new ConvexError('bad age');
  const ticketUrl = e.ticketUrl?.trim() || undefined;
  if (ticketUrl !== undefined && !(ticketUrl.length <= 500 && /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(ticketUrl))) {
    throw new ConvexError('bad url');
  }
  return {
    title: text(e.title, 2, 120, 'bad title'),
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    categories: labels(e.categories, 10, 'bad categories'),
    isFree: e.isFree,
    priceMin: e.isFree ? undefined : e.priceMin,
    priceMax: e.isFree ? undefined : e.priceMax,
    ageMin: e.ageMin,
    ageMax: e.ageMax,
    ticketUrl,
    solo: e.solo || undefined,
  };
}

export type DealInput = {
  title: string;
  description?: string;
  validWeekdays: number[];
  validFromTime?: string;
  validToTime?: string;
  validFromDate?: number;
  validToDate?: number;
  maxRedemptionsPerDay?: number;
  ageMin?: number; // 16 or 18; unset = no alcohol (docs/tech/AGE.md)
  titleAlcoholFree?: string;
  tiers: { minGroupSize: number; perk: string; perkAlcoholFree?: string; price?: number; regularPrice?: number }[];
};

/** Checked deal fields; tiers sorted by group size. Optional keys are always present (undefined = unset). */
export function checkDeal(d: DealInput) {
  const description = d.description?.trim() || undefined;
  if (description && description.length > 500) throw new ConvexError('bad description');
  const validWeekdays = [...new Set(d.validWeekdays)].sort();
  if (validWeekdays.some((w) => !Number.isInteger(w) || w < 1 || w > 7)) throw new ConvexError('bad weekdays');
  if (!time(d.validFromTime) || !time(d.validToTime)) throw new ConvexError('bad time');
  const date = (n: number | undefined) => n === undefined || Number.isSafeInteger(n);
  if (!date(d.validFromDate) || !date(d.validToDate)) throw new ConvexError('bad dates');
  if (d.validFromDate !== undefined && d.validToDate !== undefined && d.validToDate < d.validFromDate) throw new ConvexError('bad dates');
  if (d.maxRedemptionsPerDay !== undefined && !(Number.isSafeInteger(d.maxRedemptionsPerDay) && d.maxRedemptionsPerDay >= 1)) {
    throw new ConvexError('bad limit');
  }
  if (d.ageMin !== undefined && d.ageMin !== 16 && d.ageMin !== 18) throw new ConvexError('bad age');
  const titleAlcoholFree = d.titleAlcoholFree?.trim() ? text(d.titleAlcoholFree, 2, 80, 'bad alcohol-free') : undefined;
  if (titleAlcoholFree && d.ageMin === undefined) throw new ConvexError('bad alcohol-free');
  if (d.tiers.length < 1 || d.tiers.length > 6) throw new ConvexError('bad tiers');
  const tiers = d.tiers
    .map((t) => {
      if (!Number.isInteger(t.minGroupSize) || t.minGroupSize < 2 || t.minGroupSize > 50) throw new ConvexError('bad tiers');
      if (!cents(t.price) || !cents(t.regularPrice)) throw new ConvexError('bad price');
      if (t.price !== undefined && t.regularPrice !== undefined && t.regularPrice <= t.price) throw new ConvexError('bad price');
      // Unset fields are left out: Convex rejects `undefined` inside arrays. Without a variant title its perks are dropped.
      return {
        minGroupSize: t.minGroupSize,
        perk: text(t.perk, 2, 120, 'bad tiers'),
        ...(titleAlcoholFree && t.perkAlcoholFree?.trim() && { perkAlcoholFree: text(t.perkAlcoholFree, 2, 120, 'bad alcohol-free') }),
        ...(t.price !== undefined && { price: t.price }),
        ...(t.regularPrice !== undefined && { regularPrice: t.regularPrice }),
      };
    })
    .sort((a, b) => a.minGroupSize - b.minGroupSize);
  if (new Set(tiers.map((t) => t.minGroupSize)).size !== tiers.length) throw new ConvexError('bad tiers');
  if (titleAlcoholFree && !tiers.some((t) => t.perkAlcoholFree)) throw new ConvexError('bad alcohol-free');
  return {
    title: text(d.title, 2, 80, 'bad title'),
    description,
    validWeekdays,
    validFromTime: d.validFromTime,
    validToTime: d.validToTime,
    validFromDate: d.validFromDate,
    validToDate: d.validToDate,
    maxRedemptionsPerDay: d.maxRedemptionsPerDay,
    ageMin: d.ageMin,
    requiresAge18: undefined, // replaced by ageMin: saving clears the old field
    titleAlcoholFree,
    tiers,
  };
}

/**
 * Status after "publish" (create, edit of a draft, activate). Admins and trusted venues go live;
 * anything still or again under review (pending / rejected) and every item of an untrusted venue waits for an admin.
 */
export function publishState<Live extends string>(
  who: { asAdmin: boolean; needsReview: boolean },
  review: 'pending' | 'rejected' | undefined,
  live: Live,
): { status: Live | 'draft'; review: 'pending' | undefined } {
  if (!who.asAdmin && (review || who.needsReview)) return { status: 'draft', review: 'pending' };
  return { status: live, review: undefined };
}
