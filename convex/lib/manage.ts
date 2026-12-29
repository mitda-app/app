// Pure input checks for the venue dashboard (convex/manage.ts). Limits: docs/tech/MANAGE.md.
import { ConvexError } from 'convex/values';

import type { Doc } from '../_generated/dataModel';

import { metersBetween, type LatLng } from '../../src/utils/near.ts';
import { badAlcoholWords, guessAgeMin } from './alcohol.ts';
import { checkDescription } from './description.ts';
import { validHours } from './hours.ts';
import type { Slot } from './program.ts';
import { DAY, endOf, isHHMM } from './time.ts';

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

/**
 * Where an organizer's event may be: its own places, and any published place of its city (docs/tech/MANAGE.md "Events at
 * another Place"). `had`: the place the event has already; it stays allowed when it was taken down since.
 */
export const canHost = (place: { _id: string; organizerId?: string; cityId: string; status: string }, organizer: { _id: string; cityId: string }, had?: string) =>
  place.organizerId === organizer._id || (place.cityId === organizer.cityId && (place.status === 'published' || place._id === had));

/**
 * Whether a place's followers hear of an event there: only when it is by the place's own organizer or by us (`ours`),
 * never through a third party.
 */
export const placeHears = (organizerId: string | undefined, placeOwner: string | undefined, ours: boolean) => ours || !organizerId || organizerId === placeOwner;

export const MAX_RADIUS_M = 3000;
const MAX_ENTRANCES = 12;
const ENTRANCE_SLACK_M = 500; // an entrance may lie this far outside the radius (a gate down the road), never across town

/**
 * A big site around `pin`: how far it reaches and its ways in. 0 / [] clear them (returned as undefined, so a patch
 * deletes the field). An entrance far from the site would make every distance to the place wrong, so it is refused.
 */
export function checkSite(pin: LatLng, radiusM: number | undefined, entrances: { name?: string; lat: number; lng: number }[] | undefined) {
  if (radiusM !== undefined && !(Number.isFinite(radiusM) && radiusM >= 0 && radiusM <= MAX_RADIUS_M)) throw new ConvexError('bad radius');
  const radius = Math.round(radiusM ?? 0);
  if ((entrances?.length ?? 0) > MAX_ENTRANCES) throw new ConvexError('bad entrance');
  const list = (entrances ?? []).map((e) => {
    checkCoords(e.lat, e.lng);
    if (!(metersBetween(pin, e) <= radius + ENTRANCE_SLACK_M)) throw new ConvexError('bad entrance');
    const name = e.name?.trim().replace(/\s+/g, ' ');
    if (name && name.length > 40) throw new ConvexError('bad entrance');
    return { ...(name && { name }), lat: e.lat, lng: e.lng };
  });
  return { radiusM: radius || undefined, entrances: list.length ? list : undefined };
}

/** 1–3 = € to €€€; 0 = no price level (a park: nothing is sold). */
export function checkPriceLevel(n: number) {
  if (![0, 1, 2, 3].includes(n)) throw new ConvexError('bad price level');
  return n;
}

/** An admin's reason (rejection, hiding): optional, at most 300 chars. */
export function checkReason(raw: string | undefined) {
  const reason = raw?.trim() || undefined;
  if (reason && reason.length > 300) throw new ConvexError('bad reason');
  return reason;
}

/** A link someone typed (ticket shop, website): trimmed, undefined when empty; throws 'bad url' for anything but http(s). */
export function checkUrl(raw: string | undefined) {
  const url = raw?.trim() || undefined;
  if (url !== undefined && !(url.length <= 500 && /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url))) throw new ConvexError('bad url');
  return url;
}

/**
 * A phone number someone typed, as `tel:` takes it: digits with an optional leading plus ("+49 371 / 123-45" →
 * "+4937112345"); undefined when empty; throws 'bad phone' for anything else.
 */
export function checkPhone(raw: string | undefined) {
  const typed = raw?.trim() || undefined;
  if (typed === undefined) return undefined;
  const phone = typed.replace(/[\s/().-]/g, '');
  if (!/^\+?\d{6,15}$/.test(phone)) throw new ConvexError('bad phone');
  return phone;
}

/** A phone number read off a page, in the one form we store ("0371 …" → "+49371…"), or undefined when it is none. */
export function readPhone(raw: string | undefined) {
  try {
    const p = checkPhone(raw?.replace('(0)', ''));
    return p?.startsWith('0') && !p.startsWith('00') ? `+49${p.slice(1)}` : p;
  } catch {
    return undefined;
  }
}

const cents = (n: number | undefined) => n === undefined || (Number.isSafeInteger(n) && n >= 0);
const time = (s: string | undefined) => s === undefined || isHHMM(s);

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
  program?: Slot[];
  description?: string; // unset = not sent (builds before descriptions): left alone; '' clears
  subtitle?: string; // the same: unset = left alone, '' clears
};

export const MAX_SLOTS = 150;
export const MAX_TIERS = 6;
/** The highest "so often per guest" of a deal. */
export const MAX_PER_GUEST = 50;

/**
 * The programme, sorted by start; undefined for none. An act starts while the event runs (`endOf`: no end = EVENT_MS),
 * so moving the event means moving its acts with it (the form does).
 */
export function checkProgram(raw: Slot[] | undefined, event: { startsAt: number; endsAt?: number }) {
  if (!raw?.length) return undefined;
  if (raw.length > MAX_SLOTS) throw new ConvexError('bad program');
  const last = endOf(event);
  return raw
    .map((s) => {
      if (!(Number.isSafeInteger(s.startsAt) && s.startsAt >= event.startsAt && s.startsAt < last)) throw new ConvexError('bad program');
      if (s.endsAt !== undefined && !(Number.isSafeInteger(s.endsAt) && s.endsAt > s.startsAt && s.endsAt <= s.startsAt + DAY)) throw new ConvexError('bad program');
      const stage = s.stage?.trim() ? text(s.stage, 1, 40, 'bad program') : undefined;
      // Unset fields are left out: Convex rejects `undefined` inside arrays.
      return { title: text(s.title, 1, 80, 'bad program'), startsAt: s.startsAt, ...(s.endsAt !== undefined && { endsAt: s.endsAt }), ...(stage && { stage }) };
    })
    .sort((a, b) => a.startsAt - b.startsAt);
}

/** An age lock (an event's, a series', a place's): whole years, "from" not above "to"; throws 'bad age'. Ü30 parties exist, so "from" has no low cap. */
export function checkAges(ageMin: number | undefined, ageMax: number | undefined) {
  const ok = (n: number | undefined) => n === undefined || (Number.isInteger(n) && n >= 0 && n <= 99);
  if (!ok(ageMin) || !ok(ageMax) || (ageMin !== undefined && ageMax !== undefined && ageMax < ageMin)) throw new ConvexError('bad age');
  return { ageMin, ageMax };
}

/**
 * A place's age lock after a save (live at once: it only narrows who is shown the place): the sent ends over the
 * stored ones (null clears one), checked together. Nothing sent: no fields, so the patch leaves it alone.
 */
export function placeAges(p: { ageMin?: number; ageMax?: number }, sent: { ageMin?: number | null; ageMax?: number | null }) {
  if (sent.ageMin === undefined && sent.ageMax === undefined) return {};
  const end = (x: number | null | undefined, stored: number | undefined) => (x === undefined ? stored : (x ?? undefined));
  return checkAges(end(sent.ageMin, p.ageMin), end(sent.ageMax, p.ageMax));
}

type PlaceEdits = Partial<Pick<Doc<'places'>, 'categories' | 'setting' | 'priceLevel' | 'tags'>> & {
  bookingUrl?: string | null; // null removes; both are for "Reservieren" on a deal (lib/deals.ts publicDeal)
  phone?: string | null;
  ageMin?: number | null; // the age lock; null clears that end
  ageMax?: number | null;
  hours?: NonNullable<Doc<'places'>['hours']> | null;
};

/** The place fields an admin's and a venue's save treat alike (`adminPatchPlace`, `venuePatchPlace`), checked; only what was sent. */
export function placeEdits(p: { ageMin?: number; ageMax?: number }, a: PlaceEdits) {
  if (a.hours && !validHours(a.hours)) throw new ConvexError('bad hours');
  return {
    ...(a.categories && { categories: labels(a.categories, 10, 'bad categories') }),
    ...(a.setting && { setting: a.setting }),
    ...(a.priceLevel !== undefined && { priceLevel: checkPriceLevel(a.priceLevel) }),
    ...(a.tags && { tags: labels(a.tags, 20, 'bad tags') }),
    ...(a.bookingUrl !== undefined && { bookingUrl: checkUrl(a.bookingUrl ?? undefined) }),
    ...(a.phone !== undefined && { phone: checkPhone(a.phone ?? undefined) }),
    ...placeAges(p, a),
    // Edited hours are a person's own: the mark of where they were imported from (`source`) goes.
    ...(a.hours !== undefined && { hours: a.hours ? { week: a.hours.week, ...(a.hours.unset?.length && { unset: a.hours.unset }), ...(a.hours.eventsOnly && { eventsOnly: true as const }), ...(a.hours.exceptions?.length && { exceptions: a.hours.exceptions }) } : undefined }),
  };
}

/** Checked event fields. Optional keys are always present (undefined = unset), so a patch clears them; `description` only when sent. */
export function checkEvent(e: EventInput) {
  if (!Number.isSafeInteger(e.startsAt)) throw new ConvexError('bad start');
  if (e.endsAt !== undefined && !(Number.isSafeInteger(e.endsAt) && e.endsAt > e.startsAt)) throw new ConvexError('bad end');
  if (!cents(e.priceMin) || !cents(e.priceMax)) throw new ConvexError('bad price');
  if (e.priceMin !== undefined && e.priceMax !== undefined && e.priceMax < e.priceMin) throw new ConvexError('bad price');
  checkAges(e.ageMin, e.ageMax);
  const ticketUrl = checkUrl(e.ticketUrl);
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
    program: checkProgram(e.program, e),
    ...(e.description !== undefined && { description: checkDescription(e.description) }),
    ...(e.subtitle !== undefined && { subtitle: e.subtitle.trim() ? text(e.subtitle, 1, 120, 'bad title') : undefined }),
  };
}

/** True when a save sets a description other than the stored one: its translation is dropped and made again (convex/descriptions.ts). */
export const newDescription = (old: { description?: string }, next: { description?: string }) => 'description' in next && next.description !== old.description;

export type PlaceChange = { name: string; address: string; description?: string };

/**
 * What of a place waits for an admin after a save. `next.name` / `next.address`: a new identity to review; `next.description`:
 * a new text to review, null = the description went live (the waiting one is done), unset = untouched. Each part replaces
 * what waited for it; a waiting change always carries a name and address (the current ones when only the text waits).
 * undefined = nothing waits.
 */
export function placeChange(live: { name: string; address: string }, waiting: PlaceChange | undefined, next: { name?: string; address?: string; description?: string | null }): PlaceChange | undefined {
  const name = next.name ?? waiting?.name ?? live.name;
  const address = next.address ?? waiting?.address ?? live.address;
  const description = next.description === null ? undefined : (next.description ?? waiting?.description);
  if (name === live.name && address === live.address && description === undefined) return undefined;
  return { name, address, ...(description !== undefined && { description }) };
}

export type DealInput = {
  title: string;
  description?: string;
  validWeekdays: number[];
  validFromTime?: string;
  validToTime?: string;
  validFromDate?: number;
  validToDate?: number;
  perGuest?: { count: number; period: 'day' | 'week' | 'month' | 'ever' };
  cap?: { count: number; period: 'day' | 'week' | 'month' };
  rules?: DealRule[];
  finePrint?: string;
  ageMin?: number; // 16 or 18; unset = no alcohol (docs/tech/AGE.md)
  ageSure?: boolean; // the venue was asked and says `ageMin` is right although the text sounds stronger; not stored
  titleAlcoholFree?: string;
  tiers: { minGroupSize: number; perk: string; perkAlcoholFree?: string; condition?: string; price?: number; regularPrice?: number }[];
};

export const DEAL_RULES = ['perTable', 'notCombinable', 'reservation', 'dineIn'] as const;
export type DealRule = (typeof DEAL_RULES)[number];
const limitCount = (n: number) => Number.isSafeInteger(n) && n >= 1 && n <= 10_000;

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
  if (d.perGuest && !(limitCount(d.perGuest.count) && d.perGuest.count <= MAX_PER_GUEST)) throw new ConvexError('bad limit');
  if (d.cap && !limitCount(d.cap.count)) throw new ConvexError('bad limit');
  const rules = DEAL_RULES.filter((r) => d.rules?.includes(r));
  const finePrint = d.finePrint?.trim() || undefined;
  if (finePrint && finePrint.length > 300) throw new ConvexError('bad fine print');
  if (d.ageMin !== undefined && d.ageMin !== 16 && d.ageMin !== 18) throw new ConvexError('bad age');
  const titleAlcoholFree = d.titleAlcoholFree?.trim() ? text(d.titleAlcoholFree, 2, 80, 'bad alcohol-free') : undefined;
  if (titleAlcoholFree && d.ageMin === undefined) throw new ConvexError('bad alcohol-free');
  if (d.ageMin !== undefined && badAlcoholWords([d.title, description, ...d.tiers.map((t) => t.perk)].join(' | '))) throw new ConvexError('bad alcohol words');
  // Shots in the text of a deal "without alcohol": the venue has to say that it is right (the keywords also hit "nur kurze Zeit").
  if (!d.ageSure && (d.ageMin ?? 0) < (guessAgeMin([d.title, description, ...d.tiers.map((t) => t.perk)].join(' ')) ?? 0)) throw new ConvexError('alcohol unclear');
  if (d.tiers.length < 1 || d.tiers.length > MAX_TIERS) throw new ConvexError('bad tiers');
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
        ...(t.condition?.trim() && { condition: text(t.condition, 2, 80, 'bad condition') }),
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
    maxRedemptionsPerDay: undefined, // replaced by cap: saving clears the old field
    perGuest: d.perGuest,
    cap: d.cap,
    rules: rules.length ? rules : undefined,
    finePrint,
    ageMin: d.ageMin,
    requiresAge18: undefined, // replaced by ageMin: saving clears the old field
    titleAlcoholFree,
    tiers,
  };
}

/**
 * "Später veröffentlichen": when an item goes live by itself, undefined = now (a moment that has passed counts as now).
 * `before`: the event's start or the deal's last date; after that there is nothing to announce.
 */
export function checkPublishAt(at: number | undefined, now: number, before: number | undefined) {
  if (at === undefined || at <= now) return undefined;
  if (!Number.isSafeInteger(at) || at > now + 366 * DAY || (before !== undefined && at >= before)) throw new ConvexError('bad publish time');
  return at;
}

/** A save's state with a later moment: what would be live now waits as a draft that nobody has to review. */
export const holdBack = <S extends string>(state: { status: S; review: 'pending' | 'rejected' | undefined }, publishAt: number | undefined) =>
  publishAt === undefined || state.status === 'draft' ? state : { status: 'draft' as const, review: undefined };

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
