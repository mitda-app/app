// Finds (docs/tech/FINDS.md): what the sources say about events and places, matched against what we have, and the
// admin's side of it: the queue of questions, the sources and their "publish on its own" switch, the list of what was
// published without review. Reading the sources is convex/finder.ts; merging is convex/merge.ts.
import { ConvexError, v, type Infer } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { adminPatchPlace, allPlaces, decide as review, eventOut, placeText } from './admin';
import { leaveOut } from './ai';
import { eventChanged } from './changes';
import { verdictOut } from './judge';
import { townIdFor } from './cities';
import { translateLater } from './descriptions';
import { applySite, siteOf, unread } from './finder';
import { announce } from './follows';
import { markLongRun } from './lib/longRun';
import { audit, ensureHouse, requireAdmin } from './lib/access';
import { binItem } from './lib/bin';
import { purgeSource } from './lib/binKinds/content';
import { checkDescription } from './lib/description';
import { datesKey, sharedOf } from './lib/dates';
import { claimKey, clearClaim } from './lib/inbox';
import { deleteLinksOf } from './links';
import type { Fact } from './lib/extract';
import { fetchableUrl, imageFor } from './lib/images';
import { eventFacts, spotFill, marked, noteOrigins, originsOf, placeFacts, ruleFor, unsaid } from './lib/facts';
import { note, noteChange, noteFacts, notePlace, noteShown, noteWritten } from './lib/note';
import { countFind, noteEdit } from './lib/findStats';
import { validHours } from './lib/hours';
import { signals } from './lib/awareness';
import { checkAges, checkCoords, checkEvent, checkPhone, checkPriceLevel, checkUrl, labels, text } from './lib/manage';
import { mapsPlaceUrl, placeKind } from './lib/maps';
import { parseOpeningHours } from './lib/osmHours';
import { foundComplete, placeGaps } from './lib/placeGaps';
import { partsOf } from './lib/subtitle';
import { applied, bestEvent, bestPlace, CLOSE_MS, differs, NEARBY_M, placeByName, placeMatch, wouldNotify, type Field } from './lib/match';
import { metersBetween } from '../src/utils/near';
import { tellAdmins } from './lib/notify';
import { tryHit } from './lib/rateLimit';
import { CITY_TZ, DAY, HOUR } from './lib/time';
import { cached } from './lib/cache';
import { mergeEvents, mergePlaces } from './merge';
import { mirrorImages } from './mirror';
import { openRepair } from './lib/repair';
import { spotFix } from './schema';
import { startNote } from './placeNote';
import { findStockPhoto } from './stock';

// details: the detail reads scheduled in this run (`askDetail`). fresh: set by a whole read (finder.ingest), which
// collects its new events here and schedules one photo and one mirror job for all of them (`pictureLater`).
// `now`: an admin pressed a button for it, so the details are read at once and not in a batch (convex/batch.ts).
type Source = Doc<'sources'> & { details?: number; now?: boolean; fresh?: { table: 'events'; id: Id<'events'> }[] };

/** The stock photo and image copy of new events: one job each per read, not per event (Convex caps jobs per mutation). */
export async function pictureLater(ctx: MutationCtx, items: { table: 'events'; id: Id<'events'> }[]) {
  await findStockPhoto(ctx, items);
  await mirrorImages(ctx, items);
}
type Find = Doc<'finds'>;
export type Spot = NonNullable<Find['spot']>;

/** Our copies of a spot's photos (convex/maps.ts), each once. */
export const copiesOf = (spot: Spot | undefined) => [...new Set([spot?.image, ...(spot?.photos ?? [])].flatMap((x) => (x?.storageId ? [x.storageId] : [])))];

const URGENT_MS = 2 * DAY; // a question about an event this close is pushed at once
const QUEUE = 100;
// shortcut: a complete "Neuer Place" is looked for among this many open ones; give `finds` a `complete` index when more wait.
const NEW_SCAN = 1000;
const WEBSITE_GAP_MS = 5000; // between two reads of venues' websites: nobody waits for these, so the model is asked gently
const DETAIL_GAP_MS = 1000; // between two detail reads: gentle on the site. The model's limits are `claude`'s business (lib/reader.ts)

/**
 * Everything of a fact that can change what we show: two facts with the same signature say the same. `name` and
 * `subtitle` (the model's split of the title) stay out: they are a reading of `title`, not something the source says,
 * and with them every find made before the split would look changed.
 */
const sig = (f: Fact | undefined) => f && JSON.stringify([f.title, f.startsAt, f.endsAt, f.noTime, f.isFree, f.priceMin, f.priceMax, f.ageMin, f.cancelled, f.url, f.ticketUrl]);
const isPublic = (e: Doc<'events'>) => e.status === 'published' || e.status === 'cancelled';

/** A push to every admin. Routine questions at most once an hour; urgent ones always. */
export async function tellFinds(ctx: MutationCtx, body: string, urgent: boolean) {
  if (!urgent && !(await tryHit(ctx, 'finds:push', 1, HOUR))) return;
  await tellAdmins(ctx, { title: 'Funde', body }, '/manage/admin?lane=find');
}

const ask = (kind: NonNullable<Find['ask']>) => ({ ask: kind, askedAt: Date.now() });
const noAsk = { ask: undefined, askedAt: undefined };

// --- Events ---

/** Events that could be the same as one at `startsAt`: at its place within a day, and placeless ones starting close to it. */
async function eventCandidates(ctx: QueryCtx, cityId: Id<'cities'>, item: { startsAt: number; placeId?: Id<'places'> }, skip?: Id<'events'>) {
  const atPlace = item.placeId
    ? await ctx.db
        .query('events')
        .withIndex('by_place_start', (q) => q.eq('placeId', item.placeId).gte('startsAt', item.startsAt - DAY).lte('startsAt', item.startsAt + DAY))
        .take(100)
    : [];
  const close = await Promise.all(
    (['published', 'draft', 'cancelled'] as const).map((status) =>
      ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) =>
          q.eq('cityId', cityId).eq('status', status).gte('startsAt', item.startsAt - CLOSE_MS).lte('startsAt', item.startsAt + CLOSE_MS),
        )
        .take(100),
    ),
  );
  // Hidden events are out (also the losers of a merge: their winner is in the list).
  const rows = [...atPlace, ...close.flat().filter((e) => !item.placeId || !e.placeId)];
  return [...new Map(rows.map((e) => [e._id, e])).values()].filter((e) => e.status !== 'hidden' && e._id !== skip);
}

/** Complete enough to go live unseen: a place, a time, categories. Everything else waits for an admin to fill it in. */
const complete = (source: Source, f: Fact, place: Doc<'places'> | null) => !!place && !f.noTime && !f.cancelled && (f.categories?.length || source.categories.length) > 0;
/** Without an admin's look: a source that may, a complete event, and nothing the gate doubts (convex/judge.ts; unasked, it doubts nothing). */
const goesLive = (source: Source, f: Fact, place: Doc<'places'> | null, judged?: Pick<Find, 'gate'>) => source.auto && complete(source, f, place) && !judged?.gate?.doubt;
/** Live unseen with a category the model was not sure of: the inbox asks (`judge.unsorted`). */
const unsorted = (f: Fact, judged?: Pick<Find, 'category'>) => judged?.category && { unsortedAt: f.startsAt };

/**
 * Has the event's own page (and the model) asked for what the listing left out (`finder.detail`), one after the other.
 * `summarize`: a new draft without a description also gets the model's own summary of that page (a draft for admins).
 */
async function askDetail(ctx: MutationCtx, source: Source, eventId: Id<'events'>, f: Fact, summarize = false) {
  source.details = (source.details ?? 0) + 1;
  await ctx.scheduler.runAfter(source.details * DETAIL_GAP_MS, internal.finder.detail, {
    ...{ eventId, title: f.title, startsAt: f.startsAt, creator: source.name, not: source.siteImage, now: source.now, ...(summarize && { summarize }) },
    ...(!f.name && { split: true }), // no model has read this title yet: the detail's model splits it too

    url: f.url && f.url !== source.url ? f.url : undefined,
  });
}

/** The house rule: what a source finds at a bar, a pub or a club is from 16 (a shisha lounge: 18), unless a page states another age. */
export const nightAge = (place: { categories: string[] } | null) => (place?.categories.includes('shisha') ? 18 : place?.categories.some((c) => c === 'bar' || c === 'pub' || c === 'club') ? 16 : undefined);

/**
 * `said`: the admin's own description for it ('' = none), checked. Left out, a draft (not live) gets the model's summary
 * (`fact.description`), which goes live only when an admin approves it; what a source publishes on its own gets none.
 * `like`: a live date of the same event (`liveDate`): this one joins it, with its checked facts, and goes live as it.
 */
async function eventFromFact(ctx: MutationCtx, source: Source, f: Fact, place: Doc<'places'> | null, publish: boolean, said?: string, like?: Doc<'events'>) {
  const pageUrl = f.url ?? source.url;
  const description = said !== undefined ? checkDescription(said) : publish ? undefined : f.description;
  const doc = {
    cityId: source.cityId,
    placeId: place?._id,
    // A claimed place's venue manages what happens there; everything else is the house organizer's, edited by admins.
    organizerId: place?.organizerId ?? (await ensureHouse(ctx, source.cityId)),
    ...partsOf(f), // title and subtitle: the model's split, else the heuristic's (lib/subtitle.ts). The fact keeps the whole title
    startsAt: f.startsAt,
    endsAt: f.endsAt,
    categories: f.categories?.length ? f.categories : source.categories, // what the page says, else what the source is
    setting: f.setting ?? place?.setting ?? 'indoor',
    isFree: f.isFree ?? false,
    priceMin: f.isFree ? undefined : f.priceMin,
    priceMax: f.isFree ? undefined : f.priceMax,
    ageMin: f.ageMin ?? nightAge(place),
    ticketUrl: f.ticketUrl,
    source: source.name,
    sourceUrl: pageUrl,
    // The event's own picture from the page, credited to who the page names, else to the source ("Pictures" in FINDS.md).
    ...(f.image && pageUrl && { imageUrl: f.image, imageCredit: { creator: f.imageCredit ?? source.name, pageUrl } }),
    ...(description && { description }),
    verifiedAt: Date.now(),
    dates: datesKey(source.name, place?._id, f.title),
    ...(publish || like ? { status: 'published' as const } : { status: 'draft' as const, review: 'pending' as const }),
  };
  // Who set what is written down now: the find's `fact` moves on with the source, the event may not.
  const origins = { ...originsOf(eventFacts(doc, { fact: f, reader: source.reader, nightAge: nightAge(place) })), ...(said !== undefined && { description: 'admin' }) };
  const eventId = await ctx.db.insert('events', like ? { ...doc, ...sharedOf(like) } : { ...doc, origins });
  await markLongRun(ctx, eventId);
  if (description && !like) await translateLater(ctx, 'events', eventId, said !== undefined);
  if (source.fresh) source.fresh.push({ table: 'events', id: eventId });
  else await pictureLater(ctx, [{ table: 'events', id: eventId }]);
  if (!like) await askDetail(ctx, source, eventId, f, !publish && said === undefined && !description);
  await announce(ctx, 'events', eventId);
  return eventId;
}

/**
 * The source says something new about an event we have. Drafts in review follow the source. Public events follow it
 * silently only at a source that may publish on its own, and never when people would get a notice: that is a question.
 * Returns 'ask' when a question was opened.
 */
async function follow(ctx: MutationCtx, source: Source, find: Find, event: Doc<'events'>, f: Fact): Promise<'ask' | null> {
  const fields = event.startsAt < Date.now() ? [] : differs(event, f);
  const settle = { fact: f, settled: f, seenAt: Date.now(), quiet: undefined };
  if (fields.length === 0 || (!isPublic(event) && event.review !== 'pending')) {
    await ctx.db.patch(find._id, { ...settle, ...(find.ask === 'change' && noAsk) }); // the source came back to what we show
    return null;
  }
  if (event.review === 'pending' || (source.auto && isPublic(event) && !wouldNotify(event, f))) {
    await ctx.db.patch(event._id, { ...applied(event, f, fields), origins: marked(event.origins, factsOf(fields), source.reader === 'llm' ? 'ai' : 'source'), verifiedAt: Date.now() });
    await markLongRun(ctx, event._id);
    // A draft that says something else now is judged anew (`judge.run`).
    await ctx.db.patch(find._id, { ...settle, ...(isPublic(event) ? { autoAt: Date.now(), autoWhat: fields.join(',') } : { gate: undefined, category: undefined }), ...(find.ask === 'change' && noAsk) });
    await eventChanged(ctx, event);
    return null;
  }
  await ctx.db.patch(find._id, { fact: f, seenAt: Date.now(), quiet: undefined, ...ask('change') });
  return find.ask === 'change' ? null : 'ask';
}

/** The dashboard's facts (lib/facts.ts) behind the fields a source may change. */
const factsOf = (fields: Field[]) => fields.filter((k) => k !== 'cancelled').map((k) => (k === 'ageMin' ? 'age' : k));

/**
 * One fact of one source: the find that stands for it is created or brought up to date. Returns what an admin should hear.
 * `judged`: the model's word on a new one (convex/judge.ts), none while it is off or not answering.
 */
export async function takeFact(ctx: MutationCtx, source: Source, f: Fact, places: Doc<'places'>[], judged?: Pick<Find, 'gate' | 'category'>): Promise<{ asked: boolean; urgent: boolean; published: boolean }> {
  const out = (asked: boolean, published = false) => ({ asked, urgent: asked && f.startsAt - Date.now() < URGENT_MS, published });
  const find = await ctx.db
    .query('finds')
    .withIndex('by_source_key', (q) => q.eq('sourceId', source._id).eq('key', f.key))
    .first();

  if (find?.eventId) {
    const event = await ctx.db.get(find.eventId);
    // Gone = an admin deleted the draft; the find stays as the memory of that "no".
    if (!event) return out(false);
    if (find.ask === 'gone') await ctx.db.patch(find._id, noAsk); // it is listed again
    // The source now links the event's own page: read it once for what our entry still lacks.
    if (f.url && !find.fact?.url && event.startsAt > Date.now()) await askDetail(ctx, source, event._id, f);
    if (sig(f) === sig(find.settled)) {
      // The model's split of the same title is kept on the find (for `splitTitles`); the event is not touched for it.
      const resplit = !!f.name && sig(f) === sig(find.fact) && (f.name !== find.fact?.name || f.subtitle !== find.fact?.subtitle);
      await ctx.db.patch(find._id, { seenAt: Date.now(), ...(resplit && { fact: f }), ...(find.ask === 'change' && sig(f) !== sig(find.fact) && { fact: f, ...noAsk }) });
      return out(false);
    }
    return out((await follow(ctx, source, find, event, f)) === 'ask');
  }
  if (find) {
    // An open "Doppelt?" (or one answered with a deleted entry): keep what the source says current.
    await ctx.db.patch(find._id, { fact: f, seenAt: Date.now() });
    return out(false);
  }

  const place = (source.placeId ? await ctx.db.get(source.placeId) : null) ?? (f.venue ? (placeByName(f.venue, places.filter((p) => p.status === 'published')) ?? null) : null);
  const item = { title: f.title, startsAt: f.startsAt, placeId: place?._id };
  // What this source already lists under another handle is another event (two showings in one evening, a bar night next
  // to an exhibition): never matched against it.
  const candidates: Doc<'events'>[] = [];
  for (const e of await eventCandidates(ctx, source.cityId, item)) {
    const linked = await ctx.db
      .query('finds')
      .withIndex('by_event', (q) => q.eq('eventId', e._id))
      .take(20);
    if (!linked.some((x) => x.sourceId === source._id)) candidates.push(e);
  }
  const match = bestEvent(item, candidates, CITY_TZ);
  const base = { cityId: source.cityId, sourceId: source._id, key: f.key, fact: f, seenAt: Date.now(), ...judged };

  if (match?.verdict === 'same') {
    // We have it: this source now watches it too. What it says differently becomes a question (or a silent fix).
    const findId = await ctx.db.insert('finds', { ...base, eventId: match.hit._id });
    if (f.url && match.hit.review !== 'rejected' && match.hit.startsAt > Date.now()) await askDetail(ctx, source, match.hit._id, f); // its gaps may be on this source's page
    return out((await follow(ctx, source, (await ctx.db.get(findId))!, match.hit, f)) === 'ask');
  }
  if (match) {
    await ctx.db.insert('finds', { ...base, otherEventId: match.hit._id, ...ask('duplicate') });
    return out(true);
  }
  // Another date of an event that is live already joins it without a card (owner, 2026-12-21): its facts were checked.
  const like = await liveDate(ctx, datesKey(source.name, place?._id, f.title));
  const publish = !!like || goesLive(source, f, place, judged);
  const eventId = await eventFromFact(ctx, source, f, place, publish, undefined, like ?? undefined);
  await ctx.db.insert('finds', { ...base, eventId, settled: f, ...(publish && { autoAt: Date.now(), autoWhat: 'new', ...(!like && unsorted(f, judged)) }) });
  if (publish) await countFind(ctx, eventId, 'auto');
  return out(!publish, publish);
}

/** A published, upcoming date of the group `key`, which a new date joins; null when the group waits or is over. */
async function liveDate(ctx: QueryCtx, key: string) {
  const next = await ctx.db
    .query('events')
    .withIndex('by_dates', (q) => q.eq('dates', key).gte('startsAt', Date.now()))
    .take(20);
  return next.find((e) => e.status === 'published' && !e.review) ?? null;
}

/**
 * After a good read: public, upcoming events the source no longer lists become "Verschwunden". Returns how many, and how
 * many are close. `listed`: keys the page still lists but the read did not take in (beyond the finder's window or cap):
 * not gone. Only finds last seen in the past 60 days are looked at: an older one was asked about back then (finds are
 * never deleted, so the whole source would grow past any read limit).
 */
export async function markGone(ctx: MutationCtx, source: Source, at: number, listed: string[] = []) {
  const mine = await ctx.db
    .query('finds')
    .withIndex('by_source_seen', (q) => q.eq('sourceId', source._id).gte('seenAt', at - 60 * DAY).lt('seenAt', at))
    .take(2000);
  const keep = new Set(listed);
  let [gone, urgent] = [0, 0];
  for (const find of mine) {
    if (find.ask || find.quiet || (find.key !== undefined && keep.has(find.key))) continue;
    const event = find.eventId ? await ctx.db.get(find.eventId) : null;
    const place = find.placeId && !find.eventId ? await ctx.db.get(find.placeId) : null;
    // An hour of grace: pages drop what is about to start.
    if (!(event?.status === 'published' && event.startsAt > Date.now() + HOUR) && place?.status !== 'published') continue;
    await ctx.db.patch(find._id, ask('gone'));
    gone++;
    if (event && event.startsAt - Date.now() < URGENT_MS) urgent++;
  }
  return { gone, urgent };
}

// --- Places (OpenStreetMap, Google Maps) ---

// The places of the night are taken in unasked (owner, 2026-11-30): OSM's bar and pub, nightclub, biergarten. A café, a
// restaurant or a stage is asked about, and so is every place that looks like one we have. Google Maps always asks: its
// category is the one the search asked for, so a restaurant with a beer garden comes as a "Biergarten".
const NIGHT_PLACES = ['bar', 'pub', 'club', 'beergarden'];

/** Which of the two place sources a spot comes from: what its hours are credited to, and which rules hold. */
export type SpotKind = 'osm' | 'maps';
export const spotKind = (source: Pick<Doc<'sources'>, 'kind'> | null | undefined): SpotKind => (source?.kind === 'maps' ? 'maps' : 'osm');

/**
 * One place of a place source (OpenStreetMap, Google Maps). Returns 'asked' when a question was opened, 'added' when it
 * was taken in unasked. `pending`: the open "Neuer Place" questions of the city, so the two sources never ask about one
 * place twice: a place the other source already asks about is kept quiet here, and linked once an admin took it in.
 */
export async function takeSpot(ctx: MutationCtx, source: Source, spot: Spot, places: Doc<'places'>[], pending: Doc<'finds'>[] = []) {
  const kind = spotKind(source);
  const find = await ctx.db
    .query('finds')
    .withIndex('by_source_key', (q) => q.eq('sourceId', source._id).eq('key', spot.key))
    .first();
  if (find) {
    // Not ours yet, and since then an admin took it in through the other source or by hand: it is that place.
    const now = !find.placeId && !find.otherPlaceId && (!find.ask || find.ask === 'new') ? bestPlace(spot, places) : null;
    if (now?.verdict === 'same') {
      await ctx.db.patch(find._id, { spot, seenAt: Date.now(), placeId: now.hit._id, ...noAsk });
      if (!spot.closed) await fillPlace(ctx, source, now.hit, spot, kind);
      return undefined;
    }
    const place = find.placeId && (!find.ask || find.ask === 'gone') ? places.find((p) => p._id === find.placeId) : undefined;
    // The source renamed or moved a place that still reads as it did there before: a question, never done unasked.
    const was = find.spot;
    // Maps' address differs between its list ("Neumarkt 2") and its panel ("Neumarkt 2, 09111 Zentrum"): only a new name counts there.
    const moved =
      !spot.closed && !!place && !!was && ((spot.name !== was.name && place.name === was.name) || (kind === 'osm' && !!spot.address && spot.address !== was.address && place.address === was.address));
    // Maps calls a place of ours closed for good: "Verschwunden", once; listed open again, the question goes.
    const closes = !!spot.closed && place?.status === 'published' && !find.ask && !find.quiet;
    await ctx.db.patch(find._id, { spot, seenAt: Date.now(), ...(find.ask === 'gone' && !spot.closed && noAsk), ...(moved && ask('change')), ...(closes && ask('gone')) });
    if (place && !spot.closed) await fillPlace(ctx, source, place, spot, kind);
    return moved || closes ? 'asked' : undefined;
  }
  const base = { cityId: source.cityId, sourceId: source._id, key: spot.key, spot, seenAt: Date.now() };
  const best = bestPlace(spot, places); // hidden ones too: an admin's "no" to a place holds for every source
  // Google's pin of a place with our name, close by, is that place: Maps and OSM pins of one building differ by more than SAME_SPOT_M.
  const match = best && kind === 'maps' && metersBetween(spot, best.hit) <= NEARBY_M ? { ...best, verdict: 'same' as const } : best;
  if (spot.closed) {
    // Closed for good is no new place; one of ours is asked about.
    if (match?.verdict !== 'same') return undefined;
    const open = match.hit.status === 'published';
    await ctx.db.insert('finds', { ...base, placeId: match.hit._id, ...(open && ask('gone')) });
    return open ? 'asked' : undefined;
  }
  if (match?.verdict === 'same') {
    await ctx.db.insert('finds', { ...base, placeId: match.hit._id });
    await fillPlace(ctx, source, match.hit, spot, kind);
  } else if (match) await ctx.db.insert('finds', { ...base, otherPlaceId: match.hit._id, ...ask('duplicate') });
  else if (kind === 'osm' && NIGHT_PLACES.includes(spot.category ?? '')) {
    await ctx.db.insert('finds', { ...base, placeId: await placeFromSpot(ctx, source.cityId, spot, source, kind) });
    return 'added';
  } else if (kind === 'maps' || pending.some((f) => f.sourceId !== source._id && f.spot && placeMatch(spot, f.spot))) {
    // Maps asks once the place's panel is read (convex/maps.ts `took`): a list entry has no hours, website or phone, and
    // a card without them is no question anyone can answer. Or: the other source asks already.
    await ctx.db.insert('finds', base);
    return undefined;
  } else await ctx.db.insert('finds', { ...base, ...ask('new') });
  return match?.verdict === 'same' ? undefined : 'asked';
}

/** The city's open "Neuer Place" questions, for `takeSpot`. */
export const pendingPlaces = async (ctx: QueryCtx, cityId: Id<'cities'>) =>
  (
    await ctx.db
      .query('finds')
      .withIndex('by_ask', (q) => q.eq('ask', 'new'))
      .take(2000)
  ).filter((f) => f.cityId === cityId && f.spot);

/**
 * What a place source knows beyond name and pin, into a place of ours, and only where we have nothing: hours, address,
 * website, phone. Hours we took from a source and nobody edited since follow it; Google Maps' hours also replace
 * OpenStreetMap's (venues keep their Maps listing up to date), never the other way round, and nothing replaces a
 * person's. A website nobody read yet is read (`finder.website`).
 * `queue`: counts the reads asked for in this run, so they go one after the other.
 */
export async function fillPlace(ctx: MutationCtx, queue: { details?: number; now?: boolean }, place: Doc<'places'>, spot: Spot, kind: SpotKind = 'osm') {
  const week = spot.week ?? (spot.hours ? parseOpeningHours(spot.hours) : null);
  const ours = place.hours?.source === kind || (kind === 'maps' && place.hours?.source === 'osm');
  const follows = !place.hours || (ours && JSON.stringify(place.hours.week) !== JSON.stringify(week));
  const fill = {
    ...(week && follows && { hours: { week, source: kind } }),
    ...(!place.address && spot.address && { address: spot.address, townId: await townIdFor(ctx, place.cityId, spot.address) }),
    ...(!place.website && spot.website && { website: spot.website }),
    ...(!place.phone && spot.phone && { phone: spot.phone }),
    ...(spot.priceLevel && spot.priceLevel !== place.priceLevel && (unsaid(place, 'priceLevel') || place.origins?.priceLevel === 'source') && { priceLevel: spot.priceLevel }),
    // A photo only into a place with none (a stock picture is no picture of its own): a person's or an earlier one stays.
    ...(spot.image && !place.imageId && !place.imageUrl && !place.imageHidden && { imageUrl: spot.image.url, imageCredit: { creator: spot.image.creator, pageUrl: spot.image.pageUrl }, ...(spot.image.storageId && { imageCopyId: spot.image.storageId }) }),
  };
  // What it filled is the source's; hours OpenStreetMap does not have are marked so, once (lib/facts.ts `Mark`). A Maps
  // list entry has no hours to tell: only its panel does (convex/maps.ts).
  const noHours = kind === 'osm' && !week && !place.hours && !place.origins?.hours;
  const filled = ['hours', 'address', 'website', 'phone', 'priceLevel'].filter((k) => k in fill).concat('imageUrl' in fill ? ['picture'] : []);
  const patch = { ...fill, ...((filled.length > 0 || noHours) && { origins: { ...marked(place.origins, filled, 'source'), ...(noHours && { hours: 'none:source' }) } }) };
  if (Object.keys(patch).length > 0) await ctx.db.patch(place._id, patch);
  if ('imageUrl' in fill) await mirrorImages(ctx, [{ table: 'places', id: place._id }]); // clients only ever load our copy
  const url = place.website ?? spot.website;
  if (!url || place.websiteAt) return;
  queue.details = (queue.details ?? 0) + 1;
  await ctx.scheduler.runAfter(queue.details * WEBSITE_GAP_MS, internal.finder.website, { placeId: place._id, name: place.name, url, now: queue.now });
}

async function placeFromSpot(ctx: MutationCtx, cityId: Id<'cities'>, spot: Spot, queue: { details?: number; now?: boolean } = {}, kind: SpotKind = 'osm', site?: Find['site']) {
  const address = spot.address ?? '';
  const doc = {
    cityId,
    organizerId: await ensureHouse(ctx, cityId),
    name: spot.name.slice(0, 80),
    address,
    townId: await townIdFor(ctx, cityId, address),
    lat: spot.lat,
    lng: spot.lng,
    categories: placeKind(spot.category) ? [spot.category!] : [],
    ...ruleFor(spot.category),
    tags: [],
    verifiedAt: Date.now(),
    status: 'published' as const,
    ...(site && { websiteAt: site.at }), // read already: `fillPlace` does not ask for it again
  };
  const placeId = await ctx.db.insert('places', { ...doc, origins: originsOf(placeFacts(doc, { spot })) });
  await findStockPhoto(ctx, [{ table: 'places', id: placeId }]);
  await fillPlace(ctx, queue, (await ctx.db.get(placeId))!, spot, kind);
  if (site) await applySite(ctx, (await ctx.db.get(placeId))!, site);
  return placeId;
}

/**
 * The places OpenStreetMap brought that no admin has looked at yet (Funde, "Neue Orte prüfen"): what was found for each,
 * what is still missing, and what its website makes it sound like. Newest first: 15, and every complete one behind them.
 * shortcut: reads all of the OSM source's finds on every change; give `finds` a `by_checked` index when a region has thousands.
 */
export const foundPlaces = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = [];
    for (const source of (await ctx.db.query('sources').take(500)).filter((s) => s.kind === 'osm' && !s.binnedAt)) {
      const mine = await ctx.db
        .query('finds')
        .withIndex('by_source_key', (q) => q.eq('sourceId', source._id))
        .order('desc')
        .take(2000);
      const found = await Promise.all(mine.filter((f) => f.placeId && f.spot && !f.ask && !f.checkedAt).map(async (find) => ({ find, p: await ctx.db.get(find.placeId!) })));
      for (const { find, p } of found) if (p?.status === 'published') rows.push({ find, p, complete: placeGaps(p).length === 0 });
    }
    const places = await Promise.all(
      rows
        .filter((r, i) => i < 15 || r.complete)
        .map(async ({ find, p, complete }) => ({
          ...{ findId: find._id, osm: find.spot!.key, _id: p._id, name: p.name, address: p.address, lat: p.lat, lng: p.lng, categories: p.categories },
          ...{ website: p.website ?? null, websiteRead: !!p.websiteAt, image: (await imageFor(ctx, p)).image, complete },
          sounds: p.websiteKind && !p.categories.includes(p.websiteKind) ? p.websiteKind : null,
        })),
    );
    return { total: rows.length, places };
  },
});

/** "Passt" / "Ausblenden" on a place OpenStreetMap brought: looked at, not listed for checking again. */
export const checkPlace = mutation({
  args: { findId: v.id('finds'), hide: v.optional(v.boolean()) },
  handler: async (ctx, { findId, hide }) => {
    const user = await requireAdmin(ctx);
    const find = await ctx.db.get(findId);
    if (!find?.placeId || !find.spot) throw new ConvexError('not found');
    await ctx.db.patch(findId, { checkedAt: Date.now(), quiet: hide || undefined });
    const place = await ctx.db.get(find.placeId);
    if (hide) await ctx.db.patch(find.placeId, { status: 'hidden' });
    if (place && hide) await noteShown(ctx, place, false, user._id);
    else if (place) await noteFacts(ctx, place, place, ['hours', 'categories'], user._id);
    await audit(ctx, { user }, hide ? 'admin.place.hide' : 'admin.place.check', { target: find.placeId });
  },
});

/** One-off: has every place's website read again at the next OpenStreetMap run (`npx convex run finds:rewebsite`), after a change to that read. A setting or price level only an earlier rule filled in takes today's (`ruleFor`). */
export const rewebsite = internalMutation({
  args: {},
  handler: async (ctx) => {
    const places = await ctx.db.query('places').take(5000);
    for (const p of places) {
      const rule = ruleFor(p.categories[0]);
      const old = (['setting', 'priceLevel'] as const).filter((f) => p.origins?.[f] !== 'ai' && unsaid(p, f) && p[f] !== rule[f]);
      if (old.length > 0) await ctx.db.patch(p._id, { ...(old.includes('setting') && { setting: rule.setting }), ...(old.includes('priceLevel') && { priceLevel: rule.priceLevel }), origins: marked(p.origins, old, 'default') });
    }
    const read = places.filter((p) => p.websiteAt);
    for (const p of read) await ctx.db.patch(p._id, { websiteAt: undefined });
    return read.length;
  },
});

// --- The duplicate check for entries saved by hand ---

/** Is there an answered or open "Doppelt?" for this pair already (either way round)? */
async function pairKnown(ctx: QueryCtx, kind: 'event' | 'place', a: string, b: string) {
  const of = (id: string) =>
    kind === 'event'
      ? ctx.db.query('finds').withIndex('by_event', (q) => q.eq('eventId', id as Id<'events'>)).take(50)
      : ctx.db.query('finds').withIndex('by_place', (q) => q.eq('placeId', id as Id<'places'>)).take(50);
  const rows = [...(await of(a)), ...(await of(b))];
  return rows.some((f) => !f.sourceId && [f.otherEventId, f.otherPlaceId].some((o) => o === a || o === b));
}

/** A "Doppelt?" just opened: admins hear it, and the model compares the two for its card. */
async function askedTwice(ctx: MutationCtx, body: string, urgent: boolean) {
  await ctx.scheduler.runAfter(0, internal.judge.run, { now: true });
  await tellFinds(ctx, body, urgent);
}

/**
 * Call after an event or a place was created by hand: an entry that looks like one we have becomes a "Doppelt?" for the
 * admins, at once. Nothing is blocked: the venue's save goes through. `among`: the city's places, when the caller has read them.
 */
export async function flagDuplicate(ctx: MutationCtx, table: 'events' | 'places', id: Id<'events'> | Id<'places'>, quietly = false, among?: Doc<'places'>[]) {
  if (table === 'events') {
    const e = await ctx.db.get(id as Id<'events'>);
    if (!e || e.seriesId || e.status === 'hidden') return false; // a series' dates come from one rule
    const match = bestEvent(e, await eventCandidates(ctx, e.cityId, e, e._id), CITY_TZ);
    if (!match || (await pairKnown(ctx, 'event', e._id, match.hit._id))) return false;
    await ctx.db.insert('finds', { cityId: e.cityId, eventId: e._id, otherEventId: match.hit._id, seenAt: Date.now(), ...ask('duplicate') });
    if (!quietly) await askedTwice(ctx, `Doppelt? „${e.title}“ sieht aus wie „${match.hit.title}“.`, isPublic(e) && isPublic(match.hit));
    return true;
  }
  const p = await ctx.db.get(id as Id<'places'>);
  if (!p) return false;
  const others = (among ?? (await allPlaces(ctx, [{ _id: p.cityId }]))).filter((x) => x._id !== p._id && x.status === 'published');
  const match = bestPlace(p, others);
  if (!match || (await pairKnown(ctx, 'place', p._id, match.hit._id))) return false;
  await ctx.db.insert('finds', { cityId: p.cityId, placeId: p._id, otherPlaceId: match.hit._id, seenAt: Date.now(), ...ask('duplicate') });
  if (!quietly) await askedTwice(ctx, `Doppelt? „${p.name}“ sieht aus wie „${match.hit.name}“.`, p.status === 'published');
  return true;
}

/**
 * One-off: runs the duplicate check over every place and upcoming event of a city (`npx convex run finds:sweep`).
 * shortcut: one transaction; fine for a city's few hundred entries, page it when a city outgrows that.
 */
export const sweep = internalMutation({
  args: { cityId: v.id('cities') },
  handler: async (ctx, { cityId }) => {
    const places = (await allPlaces(ctx, [{ _id: cityId }])).filter((p) => p.status === 'published');
    const events = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) => q.eq('cityId', cityId).eq('status', 'published').gt('startsAt', Date.now()))
      .take(1000);
    let found = 0;
    for (const p of places) if (await flagDuplicate(ctx, 'places', p._id, true, places)) found++;
    for (const e of events) if (await flagDuplicate(ctx, 'events', e._id, true)) found++;
    return { places: places.length, events: events.length, found };
  },
});

/**
 * One-off: has the details of every upcoming event the sources found read again (`npx convex run finds:redetail`).
 * Fills gaps only. shortcut: one transaction over all finds; page it when there are more than a few thousand.
 */
export const redetail = internalMutation({
  args: {},
  handler: async (ctx) => {
    let asked = 0;
    for (const s of (await ctx.db.query('sources').take(500)).filter((x) => !x.binnedAt)) {
      const source: Source = s;
      const mine = await ctx.db
        .query('finds')
        .withIndex('by_source_key', (q) => q.eq('sourceId', s._id))
        .take(2000);
      for (const find of mine) {
        const event = find.eventId && find.fact ? await ctx.db.get(find.eventId) : null;
        if (!event || !find.fact || event.startsAt < Date.now() || event.status === 'hidden') continue;
        source.details = asked++; // one queue across all sources
        await askDetail(ctx, source, event._id, find.fact);
      }
    }
    return { asked };
  },
});

/**
 * One-off, for the events made before titles were split: gives upcoming events a source brought, whose title nobody
 * typed (its origin is the source or the model) and that have no subtitle, the split of their title. In pages of
 * `limit` events; `dryRun` (the default) changes nothing and returns what it would change.
 * `npx convex run finds:splitTitles` shows the first page; pass the returned `cursor` for the next.
 * `npx convex run finds:splitTitles '{"dryRun":false}'` does it, page after page on its own.
 */
export const splitTitles = internalMutation({
  args: { dryRun: v.optional(v.boolean()), cursor: v.optional(v.string()), limit: v.optional(v.number()) },
  handler: async (ctx, { dryRun = true, cursor, limit = 200 }) => {
    const page = await ctx.db.query('events').paginate({ cursor: cursor ?? null, numItems: Math.min(limit, 500) });
    const changes: { _id: Id<'events'>; source: string; from: string; title: string; subtitle: string | null }[] = [];
    for (const e of page.page) {
      if (e.startsAt < Date.now() || e.subtitle || e.status === 'hidden' || OWN_SOURCES.includes(e.source)) continue;
      const find = (await findsOf(ctx, e._id)).find((f) => f.sourceId && f.fact);
      const reader = find?.sourceId ? (await ctx.db.get(find.sourceId))?.reader : undefined;
      const origin = eventFacts(e, { fact: find?.fact, edits: find?.edits, reader }).title.origin;
      if (origin !== 'source' && origin !== 'ai') continue; // a person typed or confirmed it
      // The find's fact may carry the model's split of this very title; else the heuristic.
      const parts = find?.fact && find.fact.title.trim().slice(0, 120) === e.title ? partsOf(find.fact) : partsOf({ title: e.title });
      if (parts.title === e.title && !parts.subtitle) continue;
      changes.push({ _id: e._id, source: e.source, from: e.title, title: parts.title, subtitle: parts.subtitle ?? null });
      if (!dryRun) await ctx.db.patch(e._id, { title: parts.title, subtitle: parts.subtitle });
    }
    if (!dryRun && !page.isDone) await ctx.scheduler.runAfter(0, internal.finds.splitTitles, { dryRun: false, cursor: page.continueCursor, limit });
    return { dryRun, seen: page.page.length, changes, cursor: page.isDone ? null : page.continueCursor };
  },
});

/** Deletes a found draft for good, with its pictures and links. Its finds are the caller's business. */
async function dropDraft(ctx: MutationCtx, e: Doc<'events'>) {
  await ctx.db.delete(e._id);
  if (e.imageId) await ctx.storage.delete(e.imageId);
  if (e.imageCopyId) await ctx.storage.delete(e.imageCopyId);
  await deleteLinksOf(ctx, e._id);
  await clearClaim(ctx, claimKey('review', e._id));
}

const findsOf = (ctx: QueryCtx, eventId: Id<'events'>) =>
  ctx.db
    .query('finds')
    .withIndex('by_event', (q) => q.eq('eventId', eventId))
    .take(50);

const MAX_SKIP = 20;

/**
 * "Verwerfen": an admin's no to what a source found. Not a rejection: nobody is told, the draft is simply deleted.
 * - `once`: this event only. Its find stays, so the source never brings it again.
 * - `kind`: the same, and the model is told to leave out its like at this source (`note`, else the title, as its rule "Weglassen: …", convex/ai.ts).
 * - `reread`: read wrongly. The find goes too and the source is read again at once, so it comes back fresh.
 */
const discardMode = v.union(v.literal('once'), v.literal('kind'), v.literal('reread'));
type DiscardMode = Infer<typeof discardMode>;

/** One found draft discarded (see `discard`). `read` false: the source is not read again for it (another date of the group asks for that). */
async function discardOne(ctx: MutationCtx, user: Doc<'users'>, eventId: Id<'events'>, mode: DiscardMode, note?: string, read = true) {
  const e = await ctx.db.get(eventId);
  if (!e || OWN_SOURCES.includes(e.source) || e.status !== 'draft') throw new ConvexError('not a find');
  await countFind(ctx, eventId, mode === 'reread' ? 'misread' : 'discarded', user._id, note);
  const mine = await findsOf(ctx, eventId);
  await dropDraft(ctx, e);
  const said = note?.trim().slice(0, 120) || e.title;
  for (const find of mine) {
    const source = find.sourceId ? await ctx.db.get(find.sourceId) : null;
    // A "Doppelt?" about this draft is answered by its going; a find of a source is the memory of this no.
    if (!source || mode === 'reread') await ctx.db.delete(find._id);
    else if (find.ask) await ctx.db.patch(find._id, noAsk);
    if (source && mode === 'kind') await leaveOut(ctx, source._id, said, user._id);
    if (source?.active && mode === 'reread' && read) await ctx.scheduler.runAfter(0, internal.finder.read, { sourceId: source._id, force: true });
  }
  await audit(ctx, { user }, 'admin.find.discard', { target: eventId, detail: `${mode}: ${e.title}`.slice(0, 200) });
}

export const discard = mutation({
  args: { eventId: v.id('events'), mode: discardMode, note: v.optional(v.string()) },
  handler: async (ctx, { eventId, mode, note }) => {
    const user = await requireAdmin(ctx);
    await discardOne(ctx, user, eventId, mode, note);
  },
});

/**
 * The dates of one found event decided on its one inbox card (convex/lib/dates.ts, mock-up termine.html). `eventId`
 * is the card's (its cells are what the admin checked); `keep`, its other dates, go as it goes; `drop`, the dates taken
 * out on the card (×, may be the card's own), are discarded once. Approving gives every kept date the card's facts
 * first, so what was typed once holds for all. Discarding (`mode`, `note` as in `discard`) takes the rest with it.
 */
export const decideDates = mutation({
  args: { eventId: v.id('events'), keep: v.array(v.id('events')), drop: v.array(v.id('events')), approve: v.boolean(), mode: v.optional(discardMode), note: v.optional(v.string()) },
  handler: async (ctx, { eventId, keep, drop, approve, mode = 'once', note }) => {
    const user = await requireAdmin(ctx);
    const lead = await ctx.db.get(eventId);
    if (lead?.review !== 'pending' || !lead.dates) throw new ConvexError('not pending');
    const others = await Promise.all([...keep, ...drop].map((id) => ctx.db.get(id)));
    if (others.some((e) => !e || e.dates !== lead.dates || e.review !== 'pending')) throw new ConvexError('not pending');
    const going = [eventId, ...keep].filter((id) => !drop.includes(id));
    if (!going.length) throw new ConvexError('nothing left');
    if (approve) {
      const shared = sharedOf(lead);
      for (const id of going.filter((x) => x !== eventId)) {
        const e = (await ctx.db.get(id))!;
        // Our copy of the old picture goes with it; the card's link is mirrored for this date again.
        const repicture = e.imageUrl !== lead.imageUrl && !!e.imageCopyId;
        if (repicture) await ctx.storage.delete(e.imageCopyId!);
        await ctx.db.patch(id, { ...shared, ...(repicture && { imageCopyId: undefined }) });
        if (lead.imageUrl) await mirrorImages(ctx, [{ table: 'events', id }]);
      }
    }
    for (const id of drop) await discardOne(ctx, user, id, 'once');
    if (approve) for (const id of going) await review(ctx, user, 'event', id, true);
    else for (const [i, id] of going.entries()) await discardOne(ctx, user, id, mode, note, i === 0);
  },
});

/**
 * One-off (1.79): links the dates of what the sources found before `events.dates` existed: waiting drafts and upcoming
 * live events (`npx convex run finds:linkDates`). Entered by hand or by a venue: not touched. Safe to run again.
 */
export const linkDates = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const cities = await ctx.db.query('cities').take(50);
    const waiting = await ctx.db
      .query('events')
      .withIndex('by_review', (q) => q.eq('review', 'pending'))
      .take(1000);
    const live = (
      await Promise.all(
        cities.map((c) =>
          ctx.db
            .query('events')
            .withIndex('by_city_status_start', (q) => q.eq('cityId', c._id).eq('status', 'published').gte('startsAt', now))
            .take(2000),
        ),
      )
    ).flat();
    let linked = 0;
    for (const e of [...waiting, ...live]) {
      if (e.dates || OWN_SOURCES.includes(e.source)) continue;
      // The source's whole title, as the finder keys a new date: the event's may be split into title and subtitle.
      let title = e.title;
      for (const f of await findsOf(ctx, e._id)) if (f.fact && f.sourceId && (await ctx.db.get(f.sourceId))?.name === e.source) title = f.fact.title;
      await ctx.db.patch(e._id, { dates: datesKey(e.source, e.placeId, title) });
      linked++;
    }
    return { linked };
  },
});

/**
 * One-off: deletes every found draft an admin rejected, with its finds, so the sources bring them again
 * (`npx convex run finds:clearRejected`). Events entered by hand or by a venue are not touched.
 */
export const clearRejected = internalMutation({
  args: {},
  handler: async (ctx) => {
    const rejected = await ctx.db
      .query('events')
      .withIndex('by_review', (q) => q.eq('review', 'rejected'))
      .take(1000);
    const titles: string[] = [];
    for (const e of rejected) {
      if (OWN_SOURCES.includes(e.source) || e.status !== 'draft') continue;
      for (const find of await findsOf(ctx, e._id)) await ctx.db.delete(find._id);
      await dropDraft(ctx, e);
      titles.push(`${e.source}: ${e.title}`);
    }
    return { deleted: titles.length, kept: rejected.length - titles.length, titles };
  },
});

// --- Admin: the queue ---

type Get = ReturnType<typeof cached>;
async function pictureUrl(ctx: QueryCtx, f: Find) {
  const id = f.spot?.image ? f.spot.image.storageId : siteOf(f)?.image?.storageId;
  return id ? await ctx.storage.getUrl(id) : null;
}

const eventBrief = async (get: Get, id: Id<'events'> | undefined) => {
  const e = await get(id);
  if (!e) return null;
  return {
    _id: e._id,
    title: e.title,
    startsAt: e.startsAt,
    endsAt: e.endsAt ?? null,
    isFree: e.isFree,
    priceMin: e.priceMin ?? null,
    priceMax: e.priceMax ?? null,
    ageMin: e.ageMin ?? null,
    status: e.status,
    review: e.review ?? null,
    source: e.source,
    placeName: (await get(e.placeId))?.name ?? null,
    organizerId: e.organizerId ?? null, // the edit form: /manage/<organizerId>/event/<_id>
    binned: !!e.binnedAt,
  };
};

const placeBrief = async (get: Get, id: Id<'places'> | undefined) => {
  const p = await get(id);
  return p && { _id: p._id, name: p.name, address: p.address, lat: p.lat, lng: p.lng, status: p.status, categories: p.categories, binned: !!p.binnedAt };
};

/** A found place under the name it would get: without the town and the like, where the model cut them off (convex/judge.ts `fitPlaces`). */
const named = (f: Find) => f.spot && { ...f.spot, name: f.fit?.name ?? f.spot.name };

/** A spot's hours as a week: Google Maps' own, else OpenStreetMap's read. */
const weekOf = (spot: Spot) => spot.week ?? (spot.hours ? (parseOpeningHours(spot.hours) ?? undefined) : undefined);
/** A "Neuer Place" with nothing missing on its card (the inbox's filter "Vollständige Places"). */
const isComplete = (f: Find) => {
  if (f.ask !== 'new' || !f.spot) return false;
  const image = f.spot.image ?? siteOf(f)?.image;
  return foundComplete({ ...f.spot, week: weekOf(f.spot), image }, { ...siteFillOf(f), ...f.fix });
};
/** What a found place's website adds were it taken in now, for its card; null while nobody read one. */
function siteFillOf(f: Find) {
  const site = siteOf(f);
  if (!site || !f.spot) return null;
  const { awarenessPending, ...fill } = spotFill(f.spot, placeKind(f.spot.category) ? [f.spot.category!] : [], site);
  return { ...fill, ...(awarenessPending && { awareness: awarenessPending }), ...(site.hours && !weekOf(f.spot) && { hours: site.hours }), ...(site.description && { description: site.description }) };
}

/**
 * Every open question, most urgent first: events that start soon, then the oldest. Of the new ones the oldest `QUEUE`,
 * and as many complete places from behind them, so the filter finds those too.
 */
export const queue = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const now = Date.now();
    const rows = (
      await Promise.all(
        (['gone', 'change', 'duplicate', 'new'] as const).map((kind) =>
          ctx.db
            .query('finds')
            .withIndex('by_ask', (q) => q.eq('ask', kind))
            .take(kind === 'new' ? NEW_SCAN : QUEUE),
        ),
      )
    ).flatMap((of) => [...of.slice(0, QUEUE), ...of.slice(QUEUE).filter(isComplete).slice(0, QUEUE)]);
    const get = cached(ctx);
    const out = await Promise.all(
      rows.map(async (f) => {
        const source = await get(f.sourceId);
        if (source?.binnedAt) return null; // its questions wait with it in the bin
        const [event, other, place, otherPlace] = await Promise.all([
          eventBrief(get, f.eventId),
          eventBrief(get, f.otherEventId),
          placeBrief(get, f.placeId),
          placeBrief(get, f.otherPlaceId),
        ]);
        if ([event, other, place, otherPlace].some((x) => x?.binned)) return null; // a question about something in the bin waits with it
        const ours = f.ask === 'change' ? f.eventId : f.ask === 'duplicate' ? f.otherEventId : undefined;
        const full = ours && f.fact ? await get(ours) : null;
        const starts = event?.startsAt ?? f.fact?.startsAt;
        return {
          _id: f._id,
          ask: f.ask!,
          kind: f.spot || f.placeId || f.otherPlaceId ? ('place' as const) : ('event' as const),
          askedAt: f.askedAt ?? f._creationTime,
          urgent: starts !== undefined && starts > now && starts - now < URGENT_MS,
          source: source ? { name: source.name, kind: source.kind, url: f.fact?.url ?? (source.kind === 'maps' && f.key ? mapsPlaceUrl(f.key) : source.url) ?? null, auto: source.auto } : null,
          fact: f.fact ?? null,
          // `week`: OpenStreetMap's hours too as a week, for the card's hours editor.
          spot: f.spot ? { ...named(f)!, week: weekOf(f.spot) } : null,
          listedAs: f.fit?.name ? (f.spot?.name ?? null) : null, // the source's own name, when `spot` has a shorter one
          nameWhy: (f.fit?.name && f.fit.nameWhy) || null, // why the model shortened it
          complete: isComplete(f),
          fix: f.fix ?? null, // 'new': what an admin corrected on the card (`fixSpot`); it wins over `spot`
          // Our copy of the spot's photo (convex/maps.ts), else of the picture its website shows.
          picture: await pictureUrl(ctx, f),
          // 'new': what its website adds, waiting for the same yes. null: not read (`unread`: it will be; the open card asks at once, finder.ts `readFound`), or it has none.
          site: f.ask === 'new' ? siteFillOf(f) : null,
          unread: !!unread(f),
          // The photos to pick from on the card, best first (`pickPhoto`); empty with one or none.
          photos: await Promise.all((f.spot?.photos ?? []).map(async (x, i) => ({ i, url: x.storageId ? await ctx.storage.getUrl(x.storageId) : null, chosen: x.url === f.spot?.image?.url }))),
          closed: !!f.spot?.closed, // 'gone': Google Maps calls the place permanently closed (convex/maps.ts)
          fields: full ? (differs(full, f.fact!) as Field[]) : [], // 'change': what the source says differently. 'duplicate': what it would bring
          // 'duplicate': is it one thing? null while nobody judged it (convex/judge.ts).
          verdict: f.twin?.same === undefined ? null : { ...(await verdictOut(get, f.twin))!, same: f.twin.same },
          event,
          other,
          place,
          otherPlace,
        };
      }),
    );
    return out.filter((x) => x !== null).sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.askedAt - b.askedAt);
  },
});

export const OWN_SOURCES = ['organizer', 'manual', 'sample'];

/**
 * New events the finder brought in that wait for review (they are in the general queue too, `admin.queue`), with how
 * their source was read: 'llm' = by the model, 'jsonld' / 'ical' = from calendar data. Decided with `admin.reviewItem`.
 */
export const newEvents = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const get = cached(ctx);
    const pending = await ctx.db
      .query('events')
      .withIndex('by_review', (q) => q.eq('review', 'pending'))
      .take(QUEUE);
    return Promise.all(
      pending
        .filter((e) => !OWN_SOURCES.includes(e.source))
        .sort((a, b) => a.startsAt - b.startsAt)
        .map(async (e) => {
          const find = await ctx.db
            .query('finds')
            .withIndex('by_event', (q) => q.eq('eventId', e._id))
            .first();
          const source = await get(find?.sourceId);
          // What an admin still has to fill in before it is a good entry.
          const missing = [!e.placeId && 'place', find?.fact?.noTime && 'time', e.categories.length === 0 && 'categories', !e.isFree && e.priceMin === undefined && 'price'].filter((m): m is string => !!m);
          // description: the model's draft (or an admin's text), shown and edited before "Freigeben".
          return { ...(await eventOut(ctx, get, e)), description: e.description ?? null, reader: source?.reader ?? null, missing };
        }),
    );
  },
});

/**
 * Funde's quick form: add an event, or fill in what a found one lacks, at any place of the city (the venue form offers
 * only its own venue's places). The event belongs to the place's venue, else to the house organizer. A new event goes
 * live at once; `publish` approves a waiting one like "Freigeben". The fields not in the form (end age, programme, solo)
 * stay as they are.
 */
export const saveEvent = mutation({
  args: {
    eventId: v.optional(v.id('events')),
    cityId: v.id('cities'),
    title: v.string(),
    startsAt: v.number(),
    endsAt: v.optional(v.number()),
    placeId: v.optional(v.id('places')),
    categories: v.array(v.string()),
    isFree: v.boolean(),
    priceMin: v.optional(v.number()),
    priceMax: v.optional(v.number()),
    ageMin: v.optional(v.number()),
    ticketUrl: v.optional(v.string()),
    description: v.optional(v.string()), // '' clears it; left out (older builds) = keep
    publish: v.boolean(),
  },
  handler: async (ctx, { eventId, cityId, placeId, publish, description: said, ...input }) => {
    const user = await requireAdmin(ctx);
    const old = eventId ? await ctx.db.get(eventId) : null;
    if (eventId && !old) throw new ConvexError('not found');
    const city = old?.cityId ?? cityId;
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (placeId && place?.cityId !== city) throw new ConvexError('bad place');
    // shortcut: the programme is not re-checked against a moved start; the full form does that.
    const { program: _, ageMax: __, solo: ___, ...checked } = checkEvent({ ...input, ageMax: old?.ageMax });
    const fields = {
      ...checked,
      placeId: place?._id,
      organizerId: place?.organizerId ?? (await ensureHouse(ctx, city)),
      // A new place brings its setting; otherwise the event keeps its own.
      setting: place && place._id !== old?.placeId ? place.setting : (old?.setting ?? place?.setting ?? 'indoor'),
      ...(said !== undefined && { description: checkDescription(said) }),
      verifiedAt: Date.now(),
    };
    const retell = said !== undefined && fields.description !== old?.description; // the translation follows the text
    if (!old) {
      const id = await ctx.db.insert('events', { cityId: city, ...fields, source: 'manual', status: 'published' });
      await markLongRun(ctx, id);
      if (retell) await translateLater(ctx, 'events', id);
      await noteWritten(ctx, user._id, 'draft', fields.title, fields.description, { placeId: place?._id });
      await findStockPhoto(ctx, [{ table: 'events', id }]);
      await announce(ctx, 'events', id);
      await audit(ctx, { user }, 'admin.event.create', { organizerId: fields.organizerId, target: id });
      return id;
    }
    await ctx.db.patch(old._id, fields);
    await markLongRun(ctx, old._id);
    if (retell) await translateLater(ctx, 'events', old._id);
    await noteEdit(ctx, old);
    await noteOrigins(ctx, old, 'admin', user._id);
    if (publish && old.review === 'pending') await review(ctx, user, 'event', old._id, true);
    else await eventChanged(ctx, old);
    await audit(ctx, { user }, 'admin.event.update', { organizerId: fields.organizerId, target: old._id });
    return old._id;
  },
});

/**
 * The answer to one question.
 * - change: yes = show what the source says (people involved get the usual notice), no = keep ours until the source changes again
 * - gone: yes = cancel the event / hide the place, no = keep it
 * - new (a place): yes = list it, no = never ask again
 * - duplicate: yes = the same (`keepThis`: keep the newer entry instead of the older one), no = not the same, never ask again
 */
export const decide = mutation({
  // description: on "Nicht dasselbe" for a source's event, the admin's text for the new event ('' = none); left out = the model's draft
  // note: 'new', on yes: what the model does with the place next (convex/placeNote.ts)
  args: { findId: v.id('finds'), yes: v.boolean(), keepThis: v.optional(v.boolean()), description: v.optional(v.string()), note: v.optional(v.string()) },
  handler: async (ctx, { findId, yes, keepThis, description, note: told }) => {
    const user = await requireAdmin(ctx);
    const find = await ctx.db.get(findId);
    if (!find?.ask) throw new ConvexError('not pending');
    const source = find.sourceId ? await ctx.db.get(find.sourceId) : null;
    const done = { ...noAsk, quiet: !yes || undefined };
    let target: string | undefined = find.eventId ?? find.placeId;
    if (find.ask === 'duplicate') {
      const get = cached(ctx);
      const [one, other, spot, near] = await Promise.all([get(find.eventId), get(find.otherEventId), get(find.placeId), get(find.otherPlaceId)]);
      const title = [find.fact?.title ?? find.spot?.name ?? one?.title ?? spot?.name, other?.title ?? near?.name].filter(Boolean).join(' / ');
      await note(ctx, { task: 'duplicates', by: user._id, title, fields: [{ field: 'same', was: find.twin?.same === false ? 'other' : 'same', now: yes ? 'same' : 'other' }], sourceId: find.sourceId });
      // "Nicht dasselbe" with the admin's own text in place of the model's draft.
      const drafted = !yes && description !== undefined && find.fact?.description;
      if (drafted) await note(ctx, { task: 'draft', by: user._id, title: find.fact!.title, fields: [{ field: 'description', was: drafted, now: description.trim() }], sourceId: find.sourceId });
    }

    if (find.ask === 'change') {
      const event = find.eventId ? await ctx.db.get(find.eventId) : null;
      if (event && find.fact) {
        const fields = differs(event, find.fact);
        await noteChange(ctx, source, event, { ...event, ...applied(event, find.fact, fields) }, [...factsOf(fields), ...(fields.includes('cancelled') ? ['status'] : [])], yes, user._id);
      }
      if (yes && event && !event.binnedAt && find.fact) {
        await ctx.db.patch(event._id, { ...applied(event, find.fact, differs(event, find.fact)), verifiedAt: Date.now() });
        await markLongRun(ctx, event._id);
        await noteOrigins(ctx, event, 'admin', null); // an admin looked at the source's value and took it
        await eventChanged(ctx, event);
      }
      // A place OpenStreetMap renamed or moved: its name and address there become ours.
      const { spot } = find;
      const renamed = yes && !event && find.placeId && spot ? await ctx.db.get(find.placeId) : null;
      if (renamed && spot) {
        await ctx.db.patch(renamed._id, { name: spot.name, ...(spot.address && { address: spot.address, townId: await townIdFor(ctx, find.cityId, spot.address) }), verifiedAt: Date.now() });
        await noteOrigins(ctx, renamed, 'admin', null);
      }
      await ctx.db.patch(findId, { ...noAsk, settled: find.fact });
    } else if (find.ask === 'gone') {
      const event = find.eventId ? await ctx.db.get(find.eventId) : null;
      if (yes && event?.status === 'published') {
        await ctx.db.patch(event._id, { status: 'cancelled' });
        await eventChanged(ctx, event);
      } else if (yes && find.placeId) await ctx.db.patch(find.placeId, { status: 'hidden' });
      if (event && source?.reader === 'llm') await note(ctx, { task: 'listing', by: user._id, title: event.title, fields: [{ field: 'gone', was: 'gone', now: yes ? 'gone' : 'on' }], sourceId: source._id, placeId: event.placeId });
      await ctx.db.patch(findId, done);
    } else if (find.ask === 'new') {
      const found = named(find);
      if (!found) throw new ConvexError('not pending');
      // What the admin corrected on the card comes in with the place, as an admin's own values. The website first: the
      // source's is read at once (`fillPlace`), and a corrected one must be the one that is read.
      const { fix } = find;
      const spot = fix?.website === undefined ? found : { ...found, website: fix.website ?? undefined };
      const placeId = yes ? await placeFromSpot(ctx, find.cityId, spot, { now: true }, spotKind(source), siteOf(find)) : undefined;
      if (placeId && fix) {
        await adminPatchPlace(ctx, user, { placeId, ...fix });
        // Also what was only confirmed ("Stimmt so"): a person looked at it.
        const facts = Object.keys(fix).map((k) => FACT_OF[k] ?? k);
        await ctx.db.patch(placeId, { origins: marked((await ctx.db.get(placeId))?.origins, facts, 'admin') });
      }
      target = placeId;
      await notePlace(ctx, { ...find, spot: found }, yes, user._id, placeId);
      // The picture its website shows is the place's now, or nobody's.
      const picture = find.site?.image?.storageId;
      if (picture && !(placeId && (await ctx.db.get(placeId))?.imageCopyId === picture)) await ctx.storage.delete(picture);
      await ctx.db.patch(findId, { ...done, placeId, site: undefined });
      if (placeId && told?.trim()) await startNote(ctx, findId, told, user._id);
    } else if (find.sourceId && source) {
      // A source's fact or spot against an entry of ours.
      if (find.fact) {
        const other = find.otherEventId ? await ctx.db.get(find.otherEventId) : null;
        if (yes && other) {
          await ctx.db.patch(findId, { ...noAsk, eventId: other._id, otherEventId: undefined });
          await follow(ctx, source, (await ctx.db.get(findId))!, other, find.fact);
          target = other._id;
        } else {
          const places = await allPlaces(ctx, [{ _id: find.cityId }]);
          // Published places only, as when the fact came in (`takeFact`).
          const place = (source.placeId ? await ctx.db.get(source.placeId) : null) ?? (find.fact.venue ? (placeByName(find.fact.venue, places.filter((p) => p.status === 'published')) ?? null) : null);
          // Not the same, so it is new: live at once only where the source may publish, else it waits in the events queue.
          const publish = goesLive(source, find.fact, place, find);
          const eventId = await eventFromFact(ctx, { ...source, now: true }, find.fact, place, publish, description);
          await ctx.db.patch(findId, { ...noAsk, eventId, otherEventId: undefined, settled: find.fact, ...(publish && unsorted(find.fact, find)) });
          if (publish) await countFind(ctx, eventId, 'auto');
          target = eventId;
        }
      } else if (find.spot) {
        const same = yes && find.otherPlaceId ? await ctx.db.get(find.otherPlaceId) : null;
        if (same) await fillPlace(ctx, { now: true }, same, find.spot, spotKind(source));
        const placeId = same?._id ?? (await placeFromSpot(ctx, find.cityId, find.spot, { now: true }, spotKind(source)));
        await ctx.db.patch(findId, { ...noAsk, placeId, otherPlaceId: undefined });
        target = placeId;
      }
    } else if (yes) {
      // Two entries of ours: the older one stays unless the admin says otherwise. Merging closes the question (merge.ts).
      if (find.eventId && find.otherEventId) {
        const [loser, winner] = keepThis ? [find.otherEventId, find.eventId] : [find.eventId, find.otherEventId];
        await mergeEvents(ctx, loser, winner);
        target = winner;
      } else if (find.placeId && find.otherPlaceId) {
        const [loser, winner] = keepThis ? [find.otherPlaceId, find.placeId] : [find.placeId, find.otherPlaceId];
        await mergePlaces(ctx, loser, winner);
        target = winner;
      }
    } else {
      await ctx.db.patch(findId, done); // stays as the memory of "not the same"
    }
    // Answered: the photos not picked go (the picked one is the place's now, or the memory of a no).
    const after = await ctx.db.get(findId);
    if (after?.spot?.photos) {
      const { photos: _, ...spot } = after.spot;
      const keep = new Set(copiesOf(spot));
      for (const id of copiesOf(after.spot)) if (!keep.has(id)) await ctx.storage.delete(id);
      await ctx.db.patch(findId, { spot });
    }
    await audit(ctx, { user }, `admin.find.${find.ask}.${yes ? 'yes' : 'no'}`, { target, detail: find.fact?.title ?? find.spot?.name });
  },
});

// The fact behind each field of a card's corrections (lib/facts.ts `PlaceFact`), where it has another name.
const FACT_OF: Record<string, string> = { lat: 'pin', lng: 'pin', ageMin: 'age', ageMax: 'age', bookingUrl: 'booking' };

/** "Doch fragen": a place the model left out is asked about after all, and never left out again (its `fix` is there from now on). One whose panel was not read yet waits for it, as a new one does. */
export const askAgain = mutation({
  args: { findId: v.id('finds') },
  handler: async (ctx, { findId }) => {
    const user = await requireAdmin(ctx);
    const find = await ctx.db.get(findId);
    if (!find?.outAt || !find.spot) throw new ConvexError('not found');
    const waits = (await ctx.db.get(find.sourceId!))?.kind === 'maps' && !find.spot.readAt;
    await ctx.db.patch(findId, { quiet: undefined, outAt: undefined, fix: find.fix ?? {}, ...(!waits && !find.placeId && ask('new')) });
    await note(ctx, { task: 'places', by: user._id, title: find.spot.name, fields: [{ field: 'place', was: 'left out', now: 'taken back' }], sourceId: find.sourceId });
    await audit(ctx, { user }, 'admin.find.again', { target: findId, detail: find.spot.name });
  },
});

/** "Rückgängig" at a name the model shortened: the source's stands again, as an admin's own value, and the model learns it. */
export const keepName = mutation({
  args: { findId: v.id('finds') },
  handler: async (ctx, { findId }) => {
    const user = await requireAdmin(ctx);
    const find = await ctx.db.get(findId);
    if (!find?.spot || !find.fit?.name || find.placeId || find.fix?.name) throw new ConvexError('not pending');
    const { name } = find.spot;
    await ctx.db.patch(findId, { fix: { ...find.fix, name } });
    await note(ctx, { task: 'places', by: user._id, title: name, fields: [{ field: 'name', was: find.fit.name, now: name }], sourceId: find.sourceId });
    await audit(ctx, { user }, 'admin.find.name', { target: findId, detail: `${find.fit.name}>${name}` });
  },
});

/**
 * A "Neuer Place" corrected on its card, one fact at a time (the place's own editors, src/screens/manage/facts/place.tsx
 * `SpotFactEditor`): kept on the find, never on the source's `spot`, so the next read does not undo it. "Aufnehmen"
 * makes the place with it (`decide`).
 */
export const fixSpot = mutation({
  args: { findId: v.id('finds'), ...spotFix },
  handler: async (ctx, { findId, lat, lng, categories, hours, website, phone, tags, setting, priceLevel, ageMin, ageMax, description, bookingUrl, awareness, ...identity }) => {
    await requireAdmin(ctx);
    const find = await ctx.db.get(findId);
    if (find?.ask !== 'new' || !find.spot) throw new ConvexError('not pending');
    checkCoords(lat, lng);
    checkAges(ageMin ?? undefined, ageMax ?? undefined);
    if (hours && !validHours(hours)) throw new ConvexError('bad hours');
    const { source: _, ...week } = hours ?? {}; // a person's hours: no credit to a source
    const fix = {
      ...find.fix,
      ...placeText(identity),
      ...(lat !== undefined && lng !== undefined && { lat, lng }),
      ...(categories && { categories: labels(categories, 10, 'bad categories') }),
      ...(hours !== undefined && { hours: hours && (week as typeof hours) }),
      ...(website !== undefined && { website: checkUrl(website ?? undefined) ?? null }),
      ...(phone !== undefined && { phone: checkPhone(phone ?? undefined) ?? null }),
      ...(tags && { tags: labels(tags, 20, 'bad tags') }),
      ...(setting && { setting }),
      ...(priceLevel !== undefined && { priceLevel: checkPriceLevel(priceLevel) }),
      ...(ageMin !== undefined && { ageMin }),
      ...(ageMax !== undefined && { ageMax }),
      ...(description !== undefined && { description: checkDescription(description) ?? '' }),
      ...(bookingUrl !== undefined && { bookingUrl: checkUrl(bookingUrl ?? undefined) ?? null }),
      ...(awareness && { awareness: signals(awareness) }),
    };
    await ctx.db.patch(findId, { fix });
  },
});

/** The photo a "Neuer Place" gets: one of the photos its card offers (`queue` `photos`, by `i`). */
export const pickPhoto = mutation({
  args: { findId: v.id('finds'), i: v.number() },
  handler: async (ctx, { findId, i }) => {
    await requireAdmin(ctx);
    const find = await ctx.db.get(findId);
    const photo = find?.spot?.photos?.[i];
    if (!find?.ask || !find.spot || !photo) throw new ConvexError('not pending');
    await ctx.db.patch(findId, { spot: { ...find.spot, image: photo } });
  },
});

// --- Admin: what went live without review ---

/** The newest entries a source published or corrected on its own, for the occasional look. */
export const autoLog = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db
      .query('finds')
      .withIndex('by_auto', (q) => q.gt('autoAt', 0))
      .order('desc')
      .take(QUEUE);
    const get = cached(ctx);
    return (
      await Promise.all(
        rows.map(async (f) => {
          const [source, event] = await Promise.all([get(f.sourceId), eventBrief(get, f.eventId)]);
          return event && { _id: f._id, at: f.autoAt!, what: f.autoWhat ?? 'new', sourceName: source?.name ?? '', sourceUrl: f.fact?.url ?? null, event };
        }),
      )
    ).filter((x) => x !== null);
  },
});

// --- Admin: sources ---

async function placeOf(ctx: QueryCtx, get: ReturnType<typeof cached>, id: Id<'places'> | undefined) {
  const place = await get(id);
  return { placeName: place?.name ?? null, image: place ? (await imageFor(ctx, place)).image : null };
}

export const sources = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = (await ctx.db.query('sources').take(500)).filter((s) => !s.binnedAt);
    const get = cached(ctx);
    return Promise.all(
      rows.map(async (s) => ({
        _id: s._id,
        cityId: s.cityId,
        name: s.name,
        kind: s.kind,
        url: s.url ?? null,
        placeId: s.placeId ?? null,
        ...(await placeOf(ctx, get, s.placeId)), // placeName, image
        categories: s.categories,
        active: s.active,
        auto: s.auto,
        checkedAt: s.checkedAt ?? null,
        okAt: s.okAt ?? null,
        fails: s.fails,
        error: s.error ?? null, // a code: 'http 403', 'unreachable', 'ai 429', 'no key', 'no events', 'no places', 'overpass 504'
        errorDetail: s.errorDetail ?? null, // the error's own words: the Maps browser's message, the search it broke on
        work: s.work ?? null, // what a read does right now (schema `sources.work`)
        report: s.report ? { ...s.report, before: undefined } : null, // Google Maps: what the last read brought
        notes: s.notes ?? '',
        skip: s.skip ?? [],
        later: s.later ?? 0,
        dropped: s.dropped ?? 0, // events the model reported that the page did not back
        count: s.count ?? null,
        reader: s.reader ?? null, // 'ical' | 'jsonld' | 'llm' | 'osm' | 'maps': how the last good read went
        stats: s.stats ?? null, // how often admins had to correct what it found (lib/findStats.ts)
        repair: openRepair(s), // its new page, waiting for a yes (convex/repair.ts)
        repaired: s.repaired ? { was: s.repaired.was, now: s.repaired.now, at: s.repaired.at, by: (await get(s.repaired.by))?.name ?? null } : null,
      })),
    );
  },
});

/**
 * Add or edit a source and read it at once. `kind` 'web' = a page or an iCal feed (`url`); 'osm' = the city's bars, cafés,
 * clubs and stages on OpenStreetMap, 'maps' = the same on Google Maps (one of each per city). `placeId`: every event of this source happens there (a venue's own
 * calendar); left out, a source named like exactly one published place gets that place). `categories`: what its events are, set on every new one.
 */
export const saveSource = mutation({
  args: {
    sourceId: v.optional(v.id('sources')),
    cityId: v.id('cities'),
    kind: v.union(v.literal('web'), v.literal('osm'), v.literal('maps')),
    name: v.string(),
    url: v.optional(v.string()),
    placeId: v.optional(v.union(v.id('places'), v.null())), // null = no place; left out = keep it (new: the place it is named after)
    categories: v.optional(v.array(v.string())),
    active: v.optional(v.boolean()),
    notes: v.optional(v.string()), // left out (older builds) = keep
    skip: v.optional(v.array(v.string())),
  },
  handler: async (ctx, { sourceId, cityId, kind, ...args }) => {
    const user = await requireAdmin(ctx);
    const old = sourceId ? await ctx.db.get(sourceId) : null;
    if (sourceId && (!old || old.binnedAt)) throw new ConvexError('not found'); // binned: back only through the bin
    const url = kind === 'web' ? args.url?.trim() : undefined;
    if (kind === 'web' && !(url && url.length <= 500 && fetchableUrl(url))) throw new ConvexError('bad url');
    if (args.placeId && (await ctx.db.get(args.placeId))?.cityId !== cityId) throw new ConvexError('bad place');
    const all = await ctx.db
      .query('sources')
      .withIndex('by_city', (q) => q.eq('cityId', cityId))
      .take(500);
    // One in the bin counts too: restored, it would be there twice.
    if (all.some((s) => s._id !== sourceId && (kind === 'web' ? s.url === url : s.kind === kind))) throw new ConvexError('exists'); // one OSM and one Maps per city
    const name = text(args.name, 2, 60, 'bad name');
    // No place given: a source named like exactly one of our places is that venue's own calendar ("Weltecho").
    const named = kind === 'web' && !old && args.placeId === undefined ? placeByName(name, (await allPlaces(ctx, [{ _id: cityId }])).filter((p) => p.status === 'published')) : undefined;
    const doc = {
      name,
      url,
      placeId: args.placeId === null ? undefined : (args.placeId ?? old?.placeId ?? named?._id),
      categories: labels(args.categories ?? [], 5, 'bad categories'),
      active: args.active ?? true,
      notes: args.notes === undefined ? old?.notes : args.notes.trim().slice(0, 500) || undefined,
      skip: args.skip === undefined ? old?.skip : args.skip.map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, MAX_SKIP),
    };
    // Another address is another page: what was read before says nothing about it.
    const id = old
      ? (await ctx.db.patch(old._id, { ...doc, ...(old.url !== url && { hash: undefined, nextAt: undefined, fails: 0, error: undefined }) }), old._id)
      : await ctx.db.insert('sources', { ...doc, cityId, kind, auto: false, fails: 0 });
    // A link that no longer worked, replaced by hand: what a repair would have to find.
    if (old?.url && url && old.url !== url && old.fails > 0) await note(ctx, { task: 'repair', by: user._id, title: doc.name, fields: [{ field: 'url', was: old.url, now: url }], sourceId: id });
    if (doc.active) await ctx.scheduler.runAfter(0, internal.finder.read, { sourceId: id, force: true });
    await audit(ctx, { user }, old ? 'admin.source.update' : 'admin.source.create', { target: id, detail: doc.name });
    return id;
  },
});

/**
 * "Ab jetzt automatisch veröffentlichen": from now on this source's complete new events go live without review, and its
 * small corrections are applied. Cancellations and moved starts still ask. What already waits stays in the queue.
 */
export const setAuto = mutation({
  args: { sourceId: v.id('sources'), auto: v.boolean() },
  handler: async (ctx, { sourceId, auto }) => {
    const user = await requireAdmin(ctx);
    const source = await ctx.db.get(sourceId);
    if (!source || source.kind !== 'web' || source.binnedAt) throw new ConvexError('not found'); // places are never listed unseen
    await ctx.db.patch(sourceId, { auto });
    await audit(ctx, { user }, auto ? 'admin.source.auto.on' : 'admin.source.auto.off', { target: sourceId, detail: source.name });
  },
});

/** Read a source now (after adding it, or to see whether a fix on its page arrived). */
export const checkNow = mutation({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    await requireAdmin(ctx);
    await ctx.scheduler.runAfter(0, internal.finder.read, { sourceId, force: true });
  },
});

/**
 * Into the bin (convex/bin.ts): switched off, its open questions wait with it. Its events and places stay; what it
 * remembers goes when it goes for good (lib/binKinds/content.ts `purgeSource`). `more` is always false now: older
 * builds called again while it was true.
 */
export const removeSource = mutation({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    const user = await requireAdmin(ctx);
    const source = await ctx.db.get(sourceId);
    if (!source || source.binnedAt) throw new ConvexError('not found');
    return { more: false, ...(await binItem(ctx, { user, asAdmin: true }, 'source', source)) };
  },
});

/** The next step of a source gone for good, while rows are left (`purgeSource`). */
export const purgeSourceRest = internalMutation({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    if (await ctx.db.get(sourceId)) await purgeSource(ctx, sourceId);
  },
});
