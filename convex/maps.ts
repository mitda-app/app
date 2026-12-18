// The Google Maps source (docs/tech/FINDS.md "Google Maps"): read like OpenStreetMap's, once a day, through the same
// spots pipeline (finds.ts `takeSpot`, `fillPlace`). Convex cannot run a browser, so our own small service does
// (scripts/maps-browser.mjs, MAPS_URL on the internal network, like the route planner's TRANSIT_URL).
// 1. `search`: one search per kind of place around the city, each its own action, one after the other: new places,
//    places we have, places closed for good.
// 2. `lookup`: then up to LOOKUPS place panels, the longest unread first (again after 30 days): of our published places,
//    and of the places Maps found that are not ours yet, so a "Neuer Place" card is complete before anyone decides and
//    taking it in carries everything over. A list entry has only name, pin, category and street; the panel has hours,
//    website, phone, the full address and the place's own category.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalAction, internalMutation, type MutationCtx } from './_generated/server';
import { allPlaces } from './admin';
import { OSM_RADIUS, readFailed, readOk } from './finder';
import { pendingPlaces, takeSpot, tellAdmins, type Spot } from './finds';
import { env } from './lib/env';
import { picture } from './lib/instagram';
import { checkPhone } from './lib/manage';
import { fullAddress, listItem, mapsCategory, mapsWeek, osmHoursOf, panelTimes, type MapsItem } from './lib/maps';
import { NEARBY_M, placeMatch } from './lib/match';
import { nameMatches } from './lib/osmHours';
import { tryHit } from './lib/rateLimit';
import { gemini } from './lib/reader';
import { errorParts, problemText } from './lib/sourceProblem';
import { CITY_TZ, DAY, deTime, HOUR, MIN } from './lib/time';
import { spot as spotV } from './schema';
import { metersBetween } from '../src/utils/near';

// What is searched for: Google's words for our kinds of place. The category each result gets is Google's own (`mapsCategory`).
const SEARCHES = ['Bar', 'Kneipe', 'Club', 'Biergarten', 'Café', 'Restaurant', 'Kino', 'Theater', 'Kulturzentrum'];
const SEARCH_GAP_MS = 20_000;
const LOOKUPS = 250; // place panels per day, spread over 14:00 to 23:00 (lib/maps.ts `panelTimes`): every place again within a month at several thousand
const LOOKUP_GAP_MS = 25_000; // the closest two panels may be on average: one with its six photos takes the browser ~18 s
const AGAIN_MS = 30 * DAY;
const SOON_MS = 2 * DAY; // a week with a day Maps leaves open (a holiday's note) is read again this soon
const TIMEOUT_MS = 3 * MIN; // a search scrolls a long list

/**
 * The browser service's answer; errors are source codes the Quellen screen explains ('maps blocked', 'maps unreachable'),
 * with the service's own words after a colon ('maps 500: …', lib/sourceProblem.ts `errorParts`).
 */
async function browser<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  if (!env.MAPS_URL) throw new Error('maps off');
  const query = new URLSearchParams(Object.entries(params).flatMap(([k, x]) => (x === undefined ? [] : [[k, String(x)]])));
  const res = await fetch(`${env.MAPS_URL.replace(/\/$/, '')}${path}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null);
  if (!res) throw new Error('maps unreachable');
  if (res.status === 503) throw new Error('maps blocked');
  if (!res.ok) {
    const said = ((await res.json().catch(() => null)) as { error?: string } | null)?.error;
    throw new Error(`maps ${res.status}${said ? `: ${said}` : ''}`);
  }
  return (await res.json()) as T;
}

const phoneOf = (raw: string | undefined) => {
  try {
    const p = checkPhone(raw);
    return p?.startsWith('0') && !p.startsWith('00') ? `+49${p.slice(1)}` : p;
  } catch {
    return undefined;
  }
};
const webOf = (raw: string | undefined) => {
  try {
    const u = new URL(raw ?? '');
    return /^https?:$/.test(u.protocol) && u.href.length <= 500 ? u.href : undefined;
  } catch {
    return undefined;
  }
};

// --- 1. Searches ---

/** One search of the chain (`step` into SEARCHES); the last one closes the read and plans the panels. */
export const search = internalAction({
  args: { sourceId: v.id('sources'), at: v.number(), step: v.number(), count: v.number() },
  handler: async (ctx, { sourceId, at, step, count }) => {
    const s = await ctx.runQuery(internal.finder.source, { sourceId });
    if (!s || !s.active) return;
    await ctx.runMutation(internal.finder.working, { sourceId, step: 'search', name: SEARCHES[step], done: step, total: SEARCHES.length });
    try {
      const { items } = await browser<{ items: MapsItem[] }>('/search', { q: SEARCHES[step], lat: s.city.lat, lng: s.city.lng });
      const spots = items.flatMap((item): Spot[] => {
        const { label, address, closed } = listItem(item);
        const category = mapsCategory(label);
        // Not our kind of place ("Hotel"), or outside the ground OpenStreetMap covers too.
        if (!category || metersBetween(item, s.city) > OSM_RADIUS) return [];
        return [{ key: item.key, name: item.name.slice(0, 80), lat: item.lat, lng: item.lng, category, ...(address && { address }), ...(closed && { closed }) }];
      });
      const last = step + 1 >= SEARCHES.length;
      await ctx.runMutation(internal.maps.ingest, { sourceId, spots, at, count: count + spots.length, last });
      if (last) await ctx.runMutation(internal.maps.planLookups, { sourceId });
      else await ctx.scheduler.runAfter(SEARCH_GAP_MS, internal.maps.search, { sourceId, at, step: step + 1, count: count + spots.length });
    } catch (e) {
      console.warn(`maps: "${SEARCHES[step]}" failed`, e);
      const { code, detail } = errorParts(e);
      await ctx.runMutation(internal.finder.failed, { sourceId, error: code, detail: [`Suche „${SEARCHES[step]}“`, detail].filter(Boolean).join(': '), at });
    }
  },
});

/** One search's places, through the same steps as OpenStreetMap's (finds.ts `takeSpot`). The last one sets the source's state. */
export const ingest = internalMutation({
  args: { sourceId: v.id('sources'), spots: v.array(spotV), at: v.number(), count: v.number(), last: v.boolean() },
  handler: async (ctx, { sourceId, spots, at, count, last }) => {
    const s = await ctx.db.get(sourceId);
    if (!s) return;
    const places = await allPlaces(ctx, [{ _id: s.cityId }]);
    const pending = await pendingPlaces(ctx, s.cityId);
    const seen = new Set<string>(); // the same place comes from several searches ("Bar", "Kneipe")
    let asked = 0; // only places closed for good ("Verschwunden"): new places are asked once their panel is read
    for (const listed of spots) {
      if (seen.has(listed.key)) continue;
      seen.add(listed.key);
      // A list entry says less than the place's panel: what a panel read stays; the list adds only "closed for good".
      const old = await ctx.db
        .query('finds')
        .withIndex('by_source_key', (q) => q.eq('sourceId', sourceId).eq('key', listed.key))
        .first();
      const spot = old?.spot?.readAt ? { ...old.spot, closed: listed.closed || old.spot.closed || undefined } : listed;
      asked += Number((await takeSpot(ctx, s, spot, places, pending)) === 'asked');
    }
    if (last && count > 0) await readOk(ctx, s, { checkedAt: at, count, reader: 'maps' });
    else if (last) await readFailed(ctx, s, at, 'maps none');
    if (asked > 0) await tellAdmins(ctx, `Google Maps: ${asked} ${asked === 1 ? 'Place ist' : 'Places sind'} dauerhaft geschlossen.`, false);
  },
});

// --- 2. Place panels ---

/**
 * Schedules today's panels: the places Maps found that are not ours yet (not asked yet, "Neuer Place", "Doppelt?", or
 * quiet while the other source asks), then our published places; never read first, then the longest ago.
 */
export const planLookups = internalMutation({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    const s = await ctx.db.get(sourceId);
    if (!s) return;
    const now = Date.now();
    const finds = await ctx.db
      .query('finds')
      .withIndex('by_source_key', (q) => q.eq('sourceId', sourceId))
      .take(5000);
    const keyOf = new Map(finds.flatMap((f) => (f.placeId && f.key ? [[f.placeId, f.key] as const] : [])));
    const places = (await allPlaces(ctx, [{ _id: s.cityId }]))
      .filter((p) => p.status === 'published' && (p.mapsAt ?? 0) < now - AGAIN_MS)
      .sort((a, b) => (a.mapsAt ?? 0) - (b.mapsAt ?? 0))
      .map((p) => ({ placeId: p._id, key: keyOf.get(p._id), name: p.name, address: p.address, lat: p.lat, lng: p.lng }));
    // A "Neuer Place" asked before its panel was read (builds before 1.67.3) waits for it like a new one: `took` asks again.
    for (const f of finds.filter((f) => f.ask === 'new' && !f.spot?.readAt)) await ctx.db.patch(f._id, { ask: undefined, askedAt: undefined });
    const found = finds
      .filter((f) => !f.placeId && !f.quiet && f.spot && !f.spot.closed && (f.spot.readAt ?? 0) < now - AGAIN_MS)
      .sort((a, b) => (a.spot!.readAt ?? 0) - (b.spot!.readAt ?? 0))
      .map((f) => ({ findId: f._id, key: f.spot!.key, name: f.spot!.name, address: f.spot!.address ?? '', lat: f.spot!.lat, lng: f.spot!.lng }));
    // Found places first: until their panel is read nobody is asked about them.
    const today = [...found, ...places].slice(0, LOOKUPS);
    const times = panelTimes(today.length, now, LOOKUP_GAP_MS);
    for (const [i, target] of today.entries()) await ctx.scheduler.runAt(times[i], internal.maps.lookup, { sourceId, ...target });
    // The round on the Quellen tile ("Liest die 244 Places ab 14:00 Uhr", then "27 von 244"), counted up as each panel ends (`advance`).
    await ctx.db.patch(sourceId, { work: today.length > 0 ? { step: 'later', name: deTime(times[0], CITY_TZ), done: 0, total: today.length, failed: 0, at: times[0] } : undefined });
  },
});

type Photo = { url: string; author: string; authorUrl: string };
type Panel = { key: string; name: string; lat: number; lng: number; category?: string; address?: string; plus?: string; website?: string; phone?: string; hours?: string[]; closed?: boolean; photos?: Photo[]; photo?: Photo };

const PHOTO_PROMPT = `You are given numbered photos that people posted of one venue (a bar, club, café, restaurant, cinema or stage) on a map service. Pick the ONE photo that best shows a guest what this place is like, for the venue's card in an app that tells people where to go tonight.
Best: the place itself, its room and atmosphere from inside, or its front, entrance or beer garden from outside; sharp, well lit, wide enough to recognise the place; the kind of place it is (a bar's counter, a club's floor, a cinema's hall, a stage).
Never pick: a photo where a person is the subject or faces can be recognised close up; a menu, price list, flyer, poster, sign, receipt or screenshot; a logo; a single dish or drink close up (only if nothing else shows a café or restaurant); toilets, car parks or streets where the venue cannot be told; blurry, dark, tilted or heavily filtered photos.
Answer the number of the best photo. When none is acceptable, answer -1.`;
const PHOTO_SCHEMA = { type: 'object', properties: { best: { type: 'integer' } }, required: ['best'] };

/**
 * The photo to show for a place: the model's pick of the panel's photos (small copies, `=w512`). Without a model
 * (no key, an error) the first, which Maps shows first, and the error for the admins; -1 from the model: none fits, so none.
 */
async function bestPhoto(name: string, photos: Photo[]): Promise<{ photo?: Photo; error?: string }> {
  if (photos.length === 0) return {};
  try {
    const parts = await Promise.all(photos.map((p) => picture(sized(p.url, 512, 384))));
    const shown = photos.filter((_, i) => parts[i].length > 0);
    if (shown.length === 0) return { error: 'Keins der Fotos ließ sich laden' };
    const input = [{ type: 'text', text: `Venue: ${name}` }, ...parts.filter((x) => x.length > 0).flatMap((x, i) => [{ type: 'text', text: `Photo ${i}:` }, ...x])];
    const { best } = (await gemini(PHOTO_PROMPT, input, PHOTO_SCHEMA)) as { best?: number };
    return { photo: typeof best === 'number' && best >= 0 && best < shown.length ? shown[best] : undefined };
  } catch (e) {
    console.warn(`maps: photos of "${name}" not judged`, e);
    const { code, detail } = errorParts(e);
    return { photo: photos[0], error: problemText(code, detail) };
  }
}

/** A Maps photo address at another size ('…=w1600-h1200-k-no' → '…=w512-h384-k-no'), as scripts/maps-browser.mjs `sized`. */
const sized = (url: string, w: number, h: number) => `${url.replace(/=[^/=]*$/, '')}=w${w}-h${h}-k-no`;

/** One panel on Maps, for a place of ours (`placeId`) or a place Maps found (`findId`). */
export const lookup = internalAction({
  args: {
    sourceId: v.id('sources'),
    placeId: v.optional(v.id('places')),
    findId: v.optional(v.id('finds')),
    key: v.optional(v.string()),
    name: v.string(),
    address: v.string(),
    lat: v.number(),
    lng: v.number(),
  },
  handler: async (ctx, { sourceId, placeId, findId, key, name, address, lat, lng }) => {
    let panel: Panel | null;
    await ctx.runMutation(internal.finder.working, { sourceId, step: 'panel', name, keep: true });
    try {
      ({ place: panel } = await browser<{ place: Panel | null }>('/place', { q: `${name}, ${address || `${lat},${lng}`}`, name, lat, lng, key }));
    } catch (e) {
      console.warn(`maps: panel of "${name}" not read`, e); // read again on the next day's round
      const { code, detail } = errorParts(e);
      return void (await ctx.runMutation(internal.maps.panelFailed, { sourceId, name, error: code, detail }));
    }
    // Judged here (an action may call the model), only for a panel that may be the place we asked for.
    let photoError: string | undefined;
    if (panel?.photos?.length && nameMatches(panel.name, name)) {
      await ctx.runMutation(internal.finder.working, { sourceId, step: 'photos', name, keep: true });
      const judged = await bestPhoto(name, panel.photos);
      panel = { ...panel, photo: judged.photo, photos: undefined };
      photoError = judged.error;
    }
    await ctx.runMutation(internal.maps.took, { sourceId, placeId, findId, panel, photoError });
  },
});

/** What a panel says, as a spot; `soon`: its week has a day Maps leaves open, so it is read again in two days. */
function spotOf(p: Panel, now: number): { spot: Spot; soon: boolean } {
  const read = p.hours?.length ? mapsWeek(p.hours) : null;
  const week = read && !read.unset ? read.week : undefined;
  const [category, website, phone, address] = [mapsCategory(p.category), webOf(p.website), phoneOf(p.phone), fullAddress(p.address, p.plus)];
  // Credited to who took it, linked to their Maps profile: "Foto: Marcel (Google Maps)".
  const photo = p.photo && webOf(p.photo.url)?.startsWith('https://') && webOf(p.photo.authorUrl) && p.photo.author ? p.photo : undefined;
  const soon = !!read?.unset;
  return {
    soon,
    spot: {
      ...{ key: p.key.slice(0, 100), name: p.name.slice(0, 80), lat: p.lat, lng: p.lng },
      ...(category && { category }),
      ...(address && { address: address.slice(0, 200) }),
      ...(website && { website }),
      ...(phone && { phone }),
      // `hours` in OSM's words is what the "Neuer Place" card shows (older builds too); `week` is what is taken.
      ...(week && { week, hours: osmHoursOf(week) }),
      ...(p.closed && { closed: true }),
      ...(photo && { image: { url: photo.url, creator: `${photo.author.slice(0, 60)} (Google Maps)`, pageUrl: photo.authorUrl } }),
      readAt: soon ? now - AGAIN_MS + SOON_MS : now,
    },
  };
}

/**
 * A panel into its find and, for a place of ours, its gaps; a place Maps calls closed for good is asked about
 * ("Verschwunden"). Taken only when it is the place we asked for: its name, near its pin (a search can land on another).
 */
export const took = internalMutation({
  args: { sourceId: v.id('sources'), placeId: v.optional(v.id('places')), findId: v.optional(v.id('finds')), panel: v.union(v.any(), v.null()), photoError: v.optional(v.string()) },
  handler: async (ctx, { sourceId, placeId, findId, panel, photoError }) => {
    const got = await takePanel(ctx, sourceId, placeId, findId, panel as Panel | null);
    await advance(ctx, sourceId, false);
    const name = (panel as Panel | null)?.name ?? '';
    if (photoError && (await tryHit(ctx, 'maps-photos', 1, HOUR))) await tellAdmins(ctx, `Google Maps: Fotos von „${name}“ nicht bewertet, das erste genommen. ${photoError}`, true);
    return got;
  },
});

/** A panel failed (the browser, Google): counted on the round, and admins hear why, once an hour per reason. */
export const panelFailed = internalMutation({
  args: { sourceId: v.id('sources'), name: v.string(), error: v.string(), detail: v.optional(v.string()) },
  handler: async (ctx, { sourceId, name, error, detail }) => {
    await advance(ctx, sourceId, true);
    if (await tryHit(ctx, `maps-panel:${error}`, 1, HOUR)) await tellAdmins(ctx, `Google Maps: „${name}“ nicht gelesen. ${problemText(error, detail)}`, true);
  },
});

/** One panel of the round ended: counted on the Quellen tile; the last one ends the round. */
async function advance(ctx: MutationCtx, sourceId: Id<'sources'>, failed: boolean) {
  const w = (await ctx.db.get(sourceId))?.work;
  if (!w?.total) return;
  const { name: _, ...rest } = w;
  const done = (w.done ?? 0) + 1;
  await ctx.db.patch(sourceId, { work: done >= w.total ? undefined : { ...rest, step: 'panels', done, failed: (w.failed ?? 0) + Number(failed), at: Date.now() } });
}

async function takePanel(ctx: MutationCtx, sourceId: Id<'sources'>, placeId: Id<'places'> | undefined, findId: Id<'finds'> | undefined, p: Panel | null) {
  const now = Date.now();
  const [source, place, found] = await Promise.all([ctx.db.get(sourceId), placeId ? ctx.db.get(placeId) : null, findId ? ctx.db.get(findId) : null]);
  const target = place ?? found?.spot;
  if (!source || !target) return 'gone';
  const fits = !!p && typeof p.key === 'string' && nameMatches(p.name, target.name) && metersBetween(p, target) <= NEARBY_M;
  const read = fits ? spotOf(p!, now) : null;

  if (found) {
    // A place Maps found, not ours yet: the panel completes its card. Not found again: marked read all the same.
    const spot = read && read.spot.key === found.spot!.key ? read.spot : { ...found.spot!, readAt: now };
    await ctx.db.patch(found._id, { spot });
    if (found.ask || found.quiet || found.otherPlaceId) return read ? 'read' : 'no match';
    // Not asked yet (finds.ts `takeSpot` waits for the panel): ours by now (taken in through OSM or by hand) is linked;
    // else "Neuer Place", now with everything on its card, unless OSM asks about it already.
    await takeSpot(ctx, source, spot, await allPlaces(ctx, [{ _id: source.cityId }]));
    const after = await ctx.db.get(found._id);
    const otherAsks = (await pendingPlaces(ctx, source.cityId)).some((f) => f.sourceId !== sourceId && f.spot && placeMatch(spot, f.spot));
    if (after && !after.placeId && !after.ask && !otherAsks && !spot.closed) {
      await ctx.db.patch(found._id, { ask: 'new', askedAt: now });
      await tellAdmins(ctx, 'Google Maps: neue Places warten.', false); // at most once an hour (finds.ts `tellAdmins`)
    }
    return read ? 'read' : 'no match';
  }
  await ctx.db.patch(place!._id, { mapsAt: read?.soon ? now - AGAIN_MS + SOON_MS : now });
  if (!read) return 'no match';
  const { spot } = read;
  const find = await ctx.db
    .query('finds')
    .withIndex('by_source_key', (q) => q.eq('sourceId', sourceId).eq('key', spot.key))
    .first();
  if (find?.placeId && find.placeId !== place!._id) return 'other place'; // two of ours on one Maps place: a duplicate for an admin, not this
  // The search's steps, with this place as the only candidate: it is ours, so no "Neuer Place" or "Doppelt?".
  if (find && !find.placeId) await ctx.db.patch(find._id, { placeId: place!._id, otherPlaceId: undefined, ask: undefined, askedAt: undefined });
  else if (!find) await ctx.db.insert('finds', { cityId: place!.cityId, sourceId, key: spot.key, placeId: place!._id, spot, seenAt: now });
  await takeSpot(ctx, source, spot, [place!]);
  return spot.closed ? 'closed' : 'read';
}
