// The facts of a place and of an event as the dashboard shows them (docs/tech/ADMIN.md "Rework v4: the fact contract"):
// one cell per fact, with its state, where the value came from and, when it is missing, why. Pure; the queries and
// patches are in convex/facts.ts.
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import type { SiteSaid } from './extract';
import type { Hours } from './hours';
import { noteFacts } from './note.ts';
import type { Gap } from './placeGaps';
import { titleIs } from './subtitle.ts';

/** Every guest-visible fact, in the order the tile shows them. */
export const PLACE_FACTS = ['name', 'address', 'pin', 'categories', 'tags', 'hours', 'age', 'picture', 'description', 'website', 'booking', 'phone', 'awareness', 'setting', 'priceLevel'] as const;
export const EVENT_FACTS = ['title', 'startsAt', 'endsAt', 'place', 'categories', 'price', 'age', 'ticketUrl', 'picture', 'description', 'program', 'awareness'] as const;
export type PlaceFact = (typeof PLACE_FACTS)[number];
/** Characters of a note at "Aufnehmen" (convex/placeNote.ts); here, so the app does not carry its prompt. */
export const NOTE_MAX = 1000;
export type EventFact = (typeof EVENT_FACTS)[number];

/**
 * Who or what set the value. `venue` / `admin`: a person typed it. `source`: a source delivered it (OpenStreetMap, a
 * website's markup, iCal). `ai`: the model wrote or read it. `stock`: a stand-in picture. `default`: a rule filled it
 * (price level 2, "ab 16" at a bar). Stored per fact in `origins` on the row from now on; inferred for older rows.
 */
export const ORIGINS = ['venue', 'admin', 'source', 'ai', 'stock', 'default'] as const;
export type Origin = (typeof ORIGINS)[number];

/** Why a fact is missing, when we know: nobody looked yet, the source had none, the model tried and wrote none. */
export type Why = 'notTried' | 'sourceNone' | 'aiNone';

/**
 * `ok`: there, and a person set or confirmed it. `guess`: there, but from a source, the model, stock or a rule and no
 * person confirmed it. `missing`: not there. `waiting`: a venue's change waits for our review (the live value still shows).
 */
export type FactState = 'ok' | 'guess' | 'missing' | 'waiting';
export type FactInfo = { state: FactState; origin?: Origin; why?: Why };

/** `admin`: every edit is live at once. `venue`: name, address, description (untrusted) and new awareness claims wait. */
export type Side = 'admin' | 'venue';

type ImageForm = { imageUrl: string | null; imageId: Id<'_storage'> | null; imageHidden: boolean; imageCrop: { x: number; y: number; zoom: number; fit?: 'fill' | 'whole' } | null; imagePreview: string | null };

/** What `facts.place` returns: everything a place tile shows and edits. */
export type PlaceCard = ImageForm & {
  _id: Id<'places'>;
  side: Side;
  organizerId: Id<'organizers'> | null;
  organizerName: string | null;
  status: 'published' | 'hidden';
  name: string;
  address: string;
  lat: number;
  lng: number;
  categories: string[];
  tags: string[];
  setting: 'indoor' | 'outdoor' | 'mixed';
  priceLevel: number;
  hours: Hours | null;
  /** Read off its own website and not live yet: waits for its people's "Stimmt so" (convex/draftPage.ts). Only they get it. */
  hoursDraft?: Hours | null;
  /** The house's age lock; both null = for everyone. */
  ageMin: number | null;
  ageMax: number | null;
  description: string | null;
  website: string | null;
  /** For "Reservieren" on a deal with the rule "Nur mit Reservierung": the Place or an admin sets them, or they are read off its website. */
  bookingUrl: string | null;
  phone: string | null;
  /** Whether this side may set the booking link: an admin, or a venue whose entries go live at once. A new venue's is ours to set. */
  canBook: boolean;
  /** Live signals only; the waiting ones are in `awarenessPending`. */
  awareness: string[];
  awarenessPending: string[];
  awarenessNote: string | null;
  /** The picture as guests see it (own, the source's, stock), or null. */
  image: string | null;
  /** A venue's name / address / description waiting for review. */
  pendingChange: { name: string; address: string; description?: string } | null;
  reviewNote: string | null;
  gaps: Gap[];
  verifiedAt: number;
  facts: Record<PlaceFact, FactInfo>;
};

/** What `facts.event` returns: everything an event tile shows and edits. */
export type EventCard = ImageForm & {
  _id: Id<'events'>;
  side: Side;
  cityId: Id<'cities'>;
  organizerId: Id<'organizers'> | null;
  organizerName: string | null;
  status: 'draft' | 'published' | 'cancelled' | 'hidden' | 'showing';
  review: 'pending' | 'rejected' | null;
  reviewNote: string | null;
  /** 'organizer' | 'manual' | 'sample' | a source's name. */
  source: string;
  sourceUrl: string | null;
  /** How the source was read ('ical' | 'jsonld' | 'llm'), for a found event. */
  reader: string | null;
  seriesId: Id<'eventSeries'> | null;
  title: string;
  /** The second line under the title; part of the `title` fact. */
  subtitle: string | null;
  startsAt: number;
  endsAt: number | null;
  placeId: Id<'places'> | null;
  placeName: string | null;
  categories: string[];
  setting: 'indoor' | 'outdoor' | 'mixed';
  isFree: boolean;
  priceMin: number | null;
  priceMax: number | null;
  ageMin: number | null;
  ageMax: number | null;
  ticketUrl: string | null;
  description: string | null;
  program: { title: string; startsAt: number; endsAt?: number; stage?: string }[];
  awareness: string[];
  awarenessPending: string[];
  awarenessNote: string | null;
  image: string | null;
  facts: Record<EventFact, FactInfo>;
};

/**
 * What an editor saw of the keys it is about to patch, as one string. The client sends it as `expect`; the server
 * builds the same string from the stored row (through the same card shape) and refuses the patch ('changed') when
 * they differ, so nobody overwrites a value they have not seen. Pictures are not compared (`image` is skipped).
 */
export function expectOf(card: Record<string, unknown>, keys: readonly string[]) {
  return canon(
    [...keys]
      .filter((k) => k !== 'image' && k !== 'expect' && k !== 'confirm')
      .sort()
      .map((k) => [k, card[k] ?? null]),
  );
}

/** JSON with every object's keys sorted: the same value reads the same on the server and after the trip to a client. */
function canon(value: unknown) {
  return JSON.stringify(value ?? null, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
}

// --- Origins as stored (`places.origins`, `events.origins`) ---

/** What `origins[fact]` holds: who set the value, or, for a fact that is not there, who looked and found none. */
export type Mark = Origin | 'none:source' | 'none:ai';
const NONE: Record<string, Why> = { 'none:source': 'sourceNone', 'none:ai': 'aiNone' };
type Origins = Record<string, string> | undefined;

/** `origins` with `facts` set to `by`. */
export const marked = (origins: Origins, facts: readonly string[], by: Mark): Record<string, string> => ({ ...origins, ...Object.fromEntries(facts.map((f) => [f, by])) });

/** The origins to store on a row a source just brought: what the inference says while the source's own data still matches it. */
export const originsOf = (facts: Record<string, FactInfo>): Record<string, string> => Object.fromEntries(Object.entries(facts).flatMap(([k, f]) => (f.origin ? [[k, f.origin]] : [])));

// The row fields behind each fact (a crop is framing, not another picture; `awarenessPending` is a claim, not a value).
const PICTURE = ['imageId', 'imageUrl', 'imageHidden'];
const PLACE_FIELDS: Record<PlaceFact, string[]> = {
  ...{ name: ['name'], address: ['address'], pin: ['lat', 'lng'], categories: ['categories'], tags: ['tags'], hours: ['hours'], age: ['ageMin', 'ageMax'], picture: PICTURE },
  ...{ description: ['description'], website: ['website'], booking: ['bookingUrl'], phone: ['phone'], awareness: ['awareness'], setting: ['setting'], priceLevel: ['priceLevel'] },
};
const EVENT_FIELDS: Record<EventFact, string[]> = {
  ...{ title: ['title', 'subtitle'], startsAt: ['startsAt'], endsAt: ['endsAt'], place: ['placeId'], categories: ['categories'], price: ['isFree', 'priceMin', 'priceMax'] },
  ...{ age: ['ageMin', 'ageMax'], ticketUrl: ['ticketUrl'], picture: PICTURE, description: ['description'], program: ['program'], awareness: ['awareness'] },
};

/** The facts whose value differs between two versions of a place or of an event. Hours that only lost their OSM mark are the same hours. */
export function touched(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const bare = (k: string, x: unknown) => (k === 'hours' && x ? { ...x, source: undefined } : x);
  return Object.entries('title' in after ? EVENT_FIELDS : PLACE_FIELDS)
    .filter(([, keys]) => keys.some((k) => canon(bare(k, before[k])) !== canon(bare(k, after[k]))))
    .map(([fact]) => fact);
}

/**
 * Call after a save, with the row as it was: the facts it changed are `by`'s from now on (and `also`: facts a person
 * confirmed without changing them). The one place a save writes origins, so every form and patch marks alike.
 * `userId`: the person whose judgement this is: what was the model's until now is noted as a correction (lib/note.ts).
 * null: nobody judged the old value (the source has a new one).
 */
export async function noteOrigins(ctx: MutationCtx, before: Doc<'places'> | Doc<'events'>, by: Mark, userId: Id<'users'> | null, also: readonly string[] = []) {
  const id = before._id as Id<'places'>; // either table: both carry `origins`
  const after = await ctx.db.get(id);
  if (!after) return;
  const facts = [...new Set([...touched(before, after), ...also])];
  if (facts.length === 0) return;
  if (userId) await noteFacts(ctx, before, after, facts, userId, by === 'admin');
  await ctx.db.patch(id, { origins: marked(after.origins, facts, by) });
}

// --- The cells ---
//
// What `missing` means: a guest lacks it. A place: no address, no categories, no tags, no hours, no picture at all, no
// description (none waiting either). An event: no place, no categories, no price unless free, no picture at all (its
// place's counts), no description. What a thing may simply not have (a place's website and awareness signals; an
// event's end, age limit, ticket link, programme, awareness signals) is `ok` without an origin when empty: nothing to
// check, nothing to fill in before approving. Hours with some weekdays unanswered are there (`gaps` names the days).

/**
 * One cell. `has`: the value is there. `stored`: `origins[fact]`, which wins over `inferred`; an origin without its value
 * and a none-mark with a value are leftovers and ignored. A value only a person set or confirmed is `ok`.
 */
function cell(has: boolean, stored: string | undefined, inferred: Origin, o: { waiting?: boolean; optional?: boolean; why?: Why } = {}): FactInfo {
  const origin = (ORIGINS as readonly string[]).includes(stored ?? '') ? (stored as Origin) : inferred;
  if (o.waiting) return { state: 'waiting', ...(has && { origin }) };
  if (has) return { state: origin === 'venue' || origin === 'admin' ? 'ok' : 'guess', origin };
  if (o.optional) return { state: 'ok' };
  // The model's "none" is the latest word; a website nobody read yet says more than a source that had none.
  const why = stored === 'none:ai' ? 'aiNone' : (o.why ?? NONE[stored ?? '']);
  return { state: 'missing', ...(why && { why }) };
}

type Pictured = { imageId?: unknown; imageUrl?: string; imageHidden?: boolean; imageCredit?: unknown; stockImage?: unknown };

/**
 * The picture cell. "Kein Bild anzeigen" is an answer, so it is there. A picture the finder took from a page (it has a
 * credit) is the source's. A stock photo is always a guess: a stand-in is never somebody's answer. `parent`: what the
 * event's place shows in its stead.
 */
function picture(d: Pictured, stored: string | undefined, who: Origin, o: { parent?: 'own' | 'stock' | null; why?: Why } = {}): FactInfo {
  if (d.imageHidden) return cell(true, stored, who);
  if (d.imageId || d.imageUrl) return cell(true, stored, d.imageCredit && !d.imageId ? 'source' : who);
  if (o.parent === 'own') return { state: 'ok' };
  if (d.stockImage || o.parent === 'stock') return { state: 'guess', origin: 'stock' };
  return cell(false, stored, who, { why: o.why });
}

export type PlaceRow = Pictured & {
  name: string;
  address: string;
  lat: number;
  lng: number;
  categories: string[];
  tags: string[];
  setting: string;
  priceLevel: number;
  hours?: Hours | null;
  ageMin?: number;
  ageMax?: number;
  description?: string;
  website?: string;
  websiteAt?: number;
  bookingUrl?: string;
  phone?: string;
  awareness?: string[];
  awarenessPending?: string[];
  pendingChange?: { name: string; address: string; description?: string };
  origins?: Record<string, string>;
};
type SpotSaid = { name: string; lat: number; lng: number; address?: string; category?: string };

/** What the rule fills in for a new place of this kind until somebody says: a park is outside and has no price level. */
export const ruleFor = (category: string | undefined) => ({ setting: category === 'beergarden' || category === 'park' ? ('outdoor' as const) : ('indoor' as const), priceLevel: category === 'park' ? 0 : 2 });

/** The setting or price level is only the rule's or the model's: a better answer may replace it. Without an origin: when it reads as a rule's. */
export function unsaid(p: Pick<PlaceRow, 'categories' | 'setting' | 'priceLevel' | 'origins'>, fact: 'setting' | 'priceLevel') {
  const by = p.origins?.[fact];
  return by ? by === 'default' || by === 'ai' : p[fact] === ruleFor(undefined)[fact] || p[fact] === ruleFor(p.categories[0])[fact];
}

/**
 * What a place's website says, for the facts it may fill (convex/finder.ts `setWebsite`): the open ones only, never one
 * a person set or cleared. New awareness signals wait for an admin, like a venue's.
 */
export function siteFill(p: PlaceRow, said: SiteSaid) {
  const open = (fact: PlaceFact, there: unknown) => !there && !['venue', 'admin'].includes(p.origins?.[fact] ?? '');
  // Beside what a source or the model said it is, never beside a person's pick.
  const kinds = [...new Set([...p.categories, ...(said.categories ?? [])])].slice(0, 3);
  const kindsOpen = p.categories.length === 0 ? open('categories', false) : ['source', 'ai'].includes(p.origins?.categories ?? '');
  return {
    ...(kindsOpen && kinds.length > p.categories.length && { categories: kinds }),
    ...(said.setting && unsaid(p, 'setting') && { setting: said.setting }),
    ...(said.priceLevel !== undefined && unsaid(p, 'priceLevel') && { priceLevel: said.priceLevel }),
    ...(said.tags?.length && (open('tags', p.tags.length) || p.origins?.tags === 'ai') && { tags: said.tags }),
    ...((said.ageMin ?? said.ageMax) !== undefined && open('age', p.ageMin !== undefined || p.ageMax !== undefined) && { ageMin: said.ageMin, ageMax: said.ageMax }),
    ...(said.bookingUrl && open('booking', p.bookingUrl) && { bookingUrl: said.bookingUrl }),
    ...(said.phone && open('phone', p.phone) && { phone: said.phone }),
    ...(said.address && open('address', p.address) && { address: said.address }),
    // Asked once: a signal an admin refused is not brought up again.
    ...(said.awareness?.length && !p.origins?.awareness && !p.awareness?.length && !p.awarenessPending?.length && { awarenessPending: said.awareness }),
  };
}

type SpotRow = SpotSaid & { website?: string; phone?: string; priceLevel?: number };
/**
 * What a found place's website would fill in were it taken in now (convex/finds.ts `placeFromSpot`, then `applySite`):
 * for the "Neuer Place" card, so it shows before the answer what the place gets by it.
 */
export function spotFill(spot: SpotRow, categories: string[], site: { facts?: SiteSaid; kind?: string }) {
  const said = { address: spot.address ?? '', name: spot.name, lat: spot.lat, lng: spot.lng, categories, tags: [], ...ruleFor(spot.category), website: spot.website, phone: spot.phone, ...(spot.priceLevel && { priceLevel: spot.priceLevel }) };
  const ruled = said.priceLevel === ruleFor(spot.category).priceLevel;
  return siteFill({ ...said, origins: { categories: 'source', setting: 'default', priceLevel: ruled ? 'default' : 'source' } }, siteKinds(categories, site));
}
/** The website's facts; its main kind counts, without words behind it, only for a place that has no category. */
export const siteKinds = (categories: string[], { facts = {}, kind }: { facts?: SiteSaid; kind?: string }): SiteSaid => ({ ...facts, categories: facts.categories ?? (kind && categories.length === 0 ? [kind] : undefined) });

/**
 * A place's cells. `spot`: what OpenStreetMap said, for a place it brought (not one we had and it only matched): what
 * still reads as the spot is the source's, price level and setting by kind (`ruleFor`) are the rule's. `person`: whose a
 * value is when nothing tells: the venue's on a claimed place, else ours.
 */
export function placeFacts(p: PlaceRow, o: { spot?: SpotSaid | null; person?: 'venue' | 'admin' } = {}): Record<PlaceFact, FactInfo> {
  const { spot } = o;
  const who = o.person ?? 'admin';
  const s = (fact: PlaceFact) => p.origins?.[fact];
  const from = (same: boolean, by: Origin = 'source'): Origin => (spot && same ? by : who);
  // The finder reads a place's website once, for its hours and picture: until then nobody looked.
  const why = p.website && !p.websiteAt ? ('notTried' as const) : undefined;
  const wait = p.pendingChange;
  return {
    name: cell(true, s('name'), from(p.name === spot?.name.slice(0, 80)), { waiting: !!wait && wait.name !== p.name }),
    address: cell(!!p.address, s('address'), from(p.address === spot?.address), { waiting: !!wait && wait.address !== p.address }),
    pin: cell(true, s('pin'), from(p.lat === spot?.lat && p.lng === spot?.lng)),
    categories: cell(p.categories.length > 0, s('categories'), from(p.categories.length === 1 && p.categories[0] === spot?.category)),
    tags: cell(p.tags.length > 0, s('tags'), who),
    // Hours without the OSM mark on a place OSM brought whose website was read: older rows do not say who set them, so the model's.
    hours: cell(!!p.hours, s('hours'), p.hours?.source ? 'source' : from(!!p.websiteAt, 'ai'), { why }),
    age: cell(p.ageMin !== undefined || p.ageMax !== undefined, s('age'), who, { optional: true }),
    picture: picture(p, s('picture'), who, { why }),
    description: cell(!!p.description, s('description'), who, { waiting: wait?.description !== undefined && wait.description !== p.description, why }),
    website: cell(!!p.website, s('website'), 'source', { optional: true }), // only OpenStreetMap and admins set one
    booking: cell(!!p.bookingUrl, s('booking'), who, { optional: true }),
    phone: cell(!!p.phone, s('phone'), who, { optional: true }),
    awareness: cell(!!p.awareness?.length, s('awareness'), who, { waiting: !!p.awarenessPending?.length, optional: true }),
    setting: cell(true, s('setting'), from(p.setting === ruleFor(spot?.category).setting, 'default')),
    priceLevel: cell(true, s('priceLevel'), from(p.priceLevel === ruleFor(spot?.category).priceLevel, 'default')),
  };
}

export type EventRow = Pictured & {
  source: string;
  title: string;
  subtitle?: string;
  startsAt: number;
  endsAt?: number;
  placeId?: unknown;
  categories: string[];
  isFree: boolean;
  priceMin?: number;
  priceMax?: number;
  ageMin?: number;
  ageMax?: number;
  ticketUrl?: string;
  description?: string;
  program?: unknown[];
  awareness?: string[];
  awarenessPending?: string[];
  origins?: Record<string, string>;
};
type FactSaid = { title: string; startsAt: number; endsAt?: number; noTime?: boolean; isFree?: boolean; priceMin?: number; priceMax?: number; ageMin?: number; ticketUrl?: string; categories?: string[]; description?: string };

// Who typed an event no source brought, by its `source`; every other `source` is a source's name.
const OWN: Record<string, Origin | undefined> = { organizer: 'venue', manual: 'admin', sample: 'admin' };
const MIN = 60_000;

/**
 * An event's cells. For one a source brought: `fact` = what its source said last, `edits` = what admins changed
 * (`finds.edits`: 'time', '+age'), `reader` = how the source is read ('llm': what it said is the model's reading),
 * `nightAge` = the age the house rule gives at its place. A value that still reads as the fact is the source's; one an
 * admin's edit is noted for, or that reads otherwise, is ours; price, age, ticket link and text the fact does not have
 * came from the event's own page, read by the model. `placePicture`: what its place shows when it has no picture.
 */
export function eventFacts(e: EventRow, o: { fact?: FactSaid | null; edits?: string[]; reader?: string | null; nightAge?: number; placePicture?: 'own' | 'stock' | null } = {}): Record<EventFact, FactInfo> {
  const own = OWN[e.source];
  const f = o.fact;
  const read: Origin = o.reader === 'llm' ? 'ai' : 'source';
  const s = (fact: EventFact) => e.origins?.[fact];
  /** `mark`: the field's name in `edits`. `same`: it reads as the fact (undefined: the fact has none, so `other`). */
  const of = (mark: string, same: boolean | undefined, other: Origin = 'admin'): Origin =>
    own ?? (o.edits?.some((m) => m.replace('+', '') === mark) ? 'admin' : !f ? read : same === undefined ? other : same ? read : 'admin');
  const who = own ?? 'admin';
  const said = <T>(x: T | undefined, same: (x: T) => boolean) => (x === undefined ? undefined : same(x));
  const sameCategories = (list: string[]) => canon([...list].sort()) === canon([...e.categories].sort());
  return {
    title: cell(true, s('title'), of('title', f ? titleIs(e, f) : undefined)), // whole or split (lib/subtitle.ts)
    // A source that names only the day gave no time: 00:00 is our stand-in.
    startsAt: cell(true, s('startsAt'), of('time', f?.noTime ? undefined : Math.abs((f?.startsAt ?? 0) - e.startsAt) < MIN, 'default')),
    endsAt: cell(e.endsAt !== undefined, s('endsAt'), of('end', f?.endsAt === e.endsAt), { optional: true }),
    place: cell(!!e.placeId, s('place'), of('place', true)), // matched from the venue the source names, or the source's own place
    categories: cell(e.categories.length > 0, s('categories'), of('categories', f?.categories?.length ? sameCategories(f.categories) : undefined, 'default')), // none said: the source's own
    price: cell(e.isFree || e.priceMin !== undefined, s('price'), of('price', f?.isFree ? e.isFree : said(f?.priceMin, (min) => !e.isFree && min === e.priceMin), 'ai')),
    age: cell(e.ageMin !== undefined || e.ageMax !== undefined, s('age'), of('age', said(f?.ageMin, (min) => min === e.ageMin), e.ageMin === o.nightAge ? 'default' : 'ai'), { optional: true }),
    ticketUrl: cell(!!e.ticketUrl, s('ticketUrl'), of('ticket', said(f?.ticketUrl, (url) => url === e.ticketUrl), 'ai'), { optional: true }),
    picture: picture(e, s('picture'), who, { parent: o.placePicture }),
    // The model's summary, from the listing or the event's page, unless it reads otherwise than the listing's.
    description: cell(!!e.description, s('description'), own ?? (f?.description && f.description !== e.description ? 'admin' : 'ai')),
    program: cell(!!e.program?.length, s('program'), who, { optional: true }),
    awareness: cell(!!e.awareness?.length, s('awareness'), who, { waiting: !!e.awarenessPending?.length, optional: true }),
  };
}
