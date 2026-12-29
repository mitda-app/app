// Reads the sources (docs/tech/FINDS.md "Reading a source"): every hour each active source is fetched, its events are
// read by code (iCal, JSON-LD) or, for pages with neither, by Claude and checked against the page, and handed to
// convex/finds.ts. Every new event's own page is then read once for what the listing left out (`detail`).
// Internal only; a source that fails never stops the others.
import { ConvexError, v, type Infer } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { action, internalMutation, internalQuery, type ActionCtx, type MutationCtx, type QueryCtx } from './_generated/server';
import { allPlaces } from './admin';
import { ask, nextDay } from './ai';
import { patient, plain, type Job } from './batch';
import { readCinema } from './cinema';
import { townIdFor, townsOf } from './cities';
import { translateLater } from './descriptions';
import { markGone, nightAge, pendingPlaces, pictureLater, takeFact, takeSpot, tellFinds, type Spot } from './finds';
import { gateFacts } from './judge';
import { requireAdmin } from './lib/access';
import { settle, soon } from './lib/batch';
import { tombsOf } from './lib/binKinds/cascade';
import { wasPurged } from './lib/purge';
import { cinestarOf } from './lib/cinema';
import { env } from './lib/env';
import { DRAFT_PROMPT, DRAFT_SCHEMA, draftInput, ownText } from './lib/describe';
import { detailFacts, listsEvents, SITE_FACTS, siteSaid, websiteFacts, isIcal, jsonLdEvents, pageMarkup, pageText, uniqueFacts, type Detail } from './lib/extract';
import { marked, siteFill, siteKinds, touched } from './lib/facts';
import { flyerText, INSTAGRAM_NOTE, instagramHandle, instagramPosts, isInstagram, postsHtml } from './lib/instagram';
import { PLACE_CATEGORIES } from './lib/categories';
import { isLater, MAX_MARKUP, NAME_RULE, PAGE_NOTE, readPage, SCHEMA, SHARED_RULES, sha, SUMMARY_RULE, CATEGORY_RULE } from './lib/reader';
import { saidParts, titleIs } from './lib/subtitle';
import { BROWSER, fetchChecked, htmlOf, pageHtml } from './lib/fetchChecked';
import { cleanLink, readPreview } from './lib/links';
import { CITY_RADIUS, MAPS_READ_HOURS, TOWN_RADIUS } from './lib/maps';
import { leftOut, type Memory } from './lib/memory';
import { tryHit } from './lib/rateLimit';
import { mayRepair } from './lib/repair';
import { errorParts, isAlarm, isPaused, problemText } from './lib/sourceProblem';
import { CITY_TZ, DAY, HOUR, localDate, MIN, wallClock } from './lib/time';
import { copy, mirrorImages } from './mirror';
import { fact as factV, foundSite as foundSiteV, gate as gateV, guess as guessV, hours as hoursV, siteSaid as siteSaidV, spot as spotV } from './schema';

const GAP_MS = 1000; // between two sources: they may share a site. The model's limits are not kept by waiting: `claude` backs off when told
const OSM_EVERY = 23 * HOUR;
const DETAIL_RETRY = 10 * 60_000; // after the model was busy (429, 5xx); three tries
const MAX_FACTS = 200;
const AHEAD = 42 * DAY; // further out is picked up when it comes into view: a venue's whole season would flood the queue
const UA = 'mitda-finder/1.0 (+https://mitda.de)'; // Overpass asks tools to name themselves
const RETRY_MS = 3000;

/** The page, asked twice when the first try fails on the way (no answer, 5xx, 429). Throws the error code. */
async function page(url: string) {
  for (let attempt = 0; ; attempt++) {
    const got = await fetchChecked(url, BROWSER);
    if (got?.res.ok) return got;
    const again = attempt === 0 && (!got || got.res.status >= 500 || got.res.status === 429);
    if (!again) throw new Error(got ? `http ${got.res.status}` : 'unreachable');
    await new Promise((r) => setTimeout(r, RETRY_MS));
  }
}

/** Hourly: one read per active source, spread out. OpenStreetMap once a day. */
export const tick = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const active = await ctx.db
      .query('sources')
      .withIndex('by_active', (q) => q.eq('active', true))
      .take(500);
    // Google Maps only by day, like a person (lib/maps.ts `MAPS_READ_HOURS`); its panels follow in the afternoon and evening.
    const hour = wallClock(now, CITY_TZ).h;
    const daytime = hour >= MAPS_READ_HOURS[0] && hour < MAPS_READ_HOURS[1];
    // Its searches take half an hour or more: a read still at it is not begun again.
    const searching = (s: Doc<'sources'>) => s.kind === 'maps' && s.work?.step === 'search' && s.work.at > now - 10 * MIN;
    const due = active.filter((s) => !searching(s)).filter((s) => s.kind === 'web' || ((s.kind !== 'maps' || daytime) && (!s.checkedAt || s.checkedAt < now - OSM_EVERY)));
    for (const [i, s] of due.entries()) await ctx.scheduler.runAfter(i * GAP_MS, internal.finder.read, { sourceId: s._id });
  },
});

type SourceRead = (Doc<'sources'> & { city: { lat: number; lng: number }; towns: { name: string; lat: number; lng: number }[] }) | null;
export const source = internalQuery({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }): Promise<SourceRead> => {
    const s = await ctx.db.get(sourceId);
    const city = s && (await ctx.db.get(s.cityId));
    if (!s || !city || s.binnedAt) return null; // in the bin: never read, not even with "Jetzt lesen"
    const towns = s.kind === 'osm' || s.kind === 'maps' ? (await townsOf(ctx, s.cityId)).map((t) => ({ name: t.name, lat: t.lat, lng: t.lng })) : [];
    return { ...s, city: { lat: city.lat, lng: city.lng }, towns };
  },
});

// --- Claude (asked through `ask`, convex/ai.ts; the routes and the listing's prompt are in lib/reader.ts) ---

const DETAIL_PROMPT = `You are given one public event and, if there is one, the text of its own web page. ${PAGE_NOTE}
Report what the text says about THIS event; the page may also show other events, ignore them. Rules:
- Only what the text states. Never guess. A field the text does not give is left out; a missing field is correct, an invented one is a serious error.
${SHARED_RULES}
- fitAgeMin and fitAgeMax are the one exception, your own judgement: the ages of the people this event suits best, from what kind of event it is (a student party 18 to 26, an "Ü30" party 30 to 45, a techno night 18 to 30, children's theatre 4 to 10, a classical concert or a reading 30 to 75). It is not the legal minimum age. Keep the range wide rather than narrow, and leave both out when the event suits all ages alike or you cannot tell.
${CATEGORY_RULE}`;

const DETAIL_SCHEMA = {
  type: 'object',
  properties: {
    ...Object.fromEntries((['ticketUrl', 'image', 'free', 'priceMin', 'priceMax', 'ageMin', 'categories'] as const).map((k) => [k, SCHEMA.properties.events.items.properties[k]])),
    fitAgeMin: { type: 'integer' },
    fitAgeMax: { type: 'integer' },
  },
  additionalProperties: false,
};
// `split`: the event's title was read by code (iCal, JSON-LD), so this model, asked anyway, also says its two parts.
const SPLIT_RULE = `${NAME_RULE} The title meant is the EVENT's, as given above, not the page's.`;
const SPLIT_PROPS = { name: { type: 'string' }, subtitle: { type: 'string' } };

const SUMMARY_SCHEMA = { ...DETAIL_SCHEMA, properties: { ...DETAIL_SCHEMA.properties, summary: { type: 'string' } } };

/** What a place can be, as the prompts explain it: the keys of `PLACE_KINDS`. Also convex/maps.ts. */
export const KINDS_TEXT = 'restaurant, snack (a snack bar, burgers, döner, take-away), cafe, bar (cocktails, wine, a lounge), pub (a Kneipe, an Irish pub, a sports bar), shisha (a shisha lounge), beergarden, club, venue (a concert or event hall, an open-air stage), theater (also puppet theatre and Kabarett), film (a cinema), museum (also a gallery), culture (an arts or community centre with a mixed programme), play (bowling, laser tag, an escape room, karting, minigolf, a play centre), sport (climbing, a pool, an ice rink), park';
export const WEBSITE_PROMPT = `You are given the text of a venue's own website (a bar, club, café, restaurant, cinema or stage). ${PAGE_NOTE}
Report five things, each only when the text states it. Never guess: a missing field is correct, an invented one is a serious error.
- openingHours: the venue's regular weekly opening hours in OpenStreetMap syntax: days as Mo Tu We Th Fr Sa Su, 24 h times, rules separated by "; ", a closed day as "off". A place the text says is open day and night (a park): "24/7". Example: "Mo-Th 18:00-01:00; Fr,Sa 18:00-03:00; Su off". Only regular hours for the week: not the time of one event, not kitchen hours, not holidays. Leave it out when the text gives none or only "nach Veranstaltung".
- eventsOnly: only when the text says the venue itself has no regular hours and opens for its events ("nur zu Veranstaltungen geöffnet", "Öffnungszeiten: je nach Veranstaltung", "open on event nights only"): that sentence, copied exactly, at most 200 characters. A list of events, missing hours, or the hours of a box office or an office alone do not say so. Leave it out when you give openingHours.
- eventsUrl: the address of the link to the venue's own list of upcoming events ("Programm", "Events", "Veranstaltungen", "Termine", "Kalender", "Spielplan"), copied exactly from a [...](address). When this page itself lists upcoming events with their dates, give this page's address instead. Leave it out when the venue shows no events.
- kind: what the venue mainly is, by what the text says about itself: ${KINDS_TEXT}. Leave it out when the text does not make it plain.
- facts: a list, one entry for each of these the text gives (none: an empty list). "quote": the words of the text that say it, copied exactly, at most 200 characters. Look through the whole text for them.
  - kind: everything the place is to its guests, from the kinds listed above, one entry each and the main one first, at most three: a "Café & Bar" is cafe and bar, a pub with its own beer garden pub and beergarden, a club that also stages concerts club and venue. Only what someone would go there for: a restaurant that serves wine is no bar, a café with cake no restaurant.
  - setting: where its guests are: "indoor", "outdoor" (only outside: a park, an open-air stage) or "mixed" (rooms and a terrace, garden or courtyard). The quote names the seats, rooms or garden.
  - priceLevel: by the prices the text names for what most guests order: "1" cheap (a beer under 4 €, a meal under 10 €), "2" usual, "3" expensive (most main dishes above 25 €, a cocktail above 13 €). "0" only for a place where there is nothing to pay at all. The quote holds a typical price, or says that it is free.
  - tag: every one that fits, one entry each: "free" (getting in costs nothing, always), "student" (offers for students, or it is made for them), "alcohol_free_friendly" (a good choice without alcohol: more than cola and water), "solo" (who comes alone gets talking: a counter to sit at, shared tables, open games or regulars' evenings). The quote says why.
  - ageMin, ageMax: the age the house itself lets in, as a number ("Einlass ab 18"). Not the age for one event, a ticket price or a discount.
  - booking: the address of the link where a table is booked, copied exactly from a [...](address). quote "".
  - phone: the venue's own number, as written. Not a fax, an agency or a ticket line. quote "".
  - address: its street, number, postcode and town, as written, in one line. Not that of an operator elsewhere. quote "".
  - awareness: only what the text plainly promises: "awareness_team" (trained people on site), "awareness_concept" (rules against assault and discrimination), "queer_friendly", "approachable" (staff trained to help when someone is harassed), "free_water" (free tap water), "quiet_room". One entry each.`;

export const PLACE_KINDS: string[] = [...PLACE_CATEGORIES];
export const WEBSITE_SCHEMA = {
  type: 'object',
  properties: {
    ...{ openingHours: { type: 'string' }, eventsOnly: { type: 'string' }, eventsUrl: { type: 'string' }, kind: { type: 'string', enum: PLACE_KINDS } },
    facts: { type: 'array', items: { type: 'object', properties: { fact: { type: 'string', enum: SITE_FACTS }, value: { type: 'string' }, quote: { type: 'string' } }, required: ['fact', 'value', 'quote'], additionalProperties: false } },
  },
  required: ['facts'],
  additionalProperties: false,
};

// --- OpenStreetMap: the places of the night ---

// The public Overpass servers are often busy (502, 504, 429): the next one is asked, in this order.
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
// 7 km around the city's centre and 4 km around each town of the region (owner, 2026-12-27), as Google Maps searches.
const OSM_CATEGORY: Record<string, string> = { bar: 'bar', pub: 'pub', hookah_lounge: 'shisha', nightclub: 'club', biergarten: 'beergarden', cafe: 'cafe', restaurant: 'restaurant', fast_food: 'snack', cinema: 'film', theatre: 'theater', arts_centre: 'culture' };

// Things to do, under OSM's `leisure` key. shortcut: no climbing halls (a `sports_centre` with `sport=climbing`, among
// every gym and club's hall) and no pools (`swimming_pool` is every garden's): Google Maps finds those.
const OSM_LEISURE: Record<string, string> = { ...Object.fromEntries(['escape_game', 'bowling_alley', 'miniature_golf', 'indoor_play', 'trampoline_park'].map((k) => [k, 'play'])), water_park: 'sport', ice_rink: 'sport' };

type Element = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

async function overpass(city: { lat: number; lng: number }, towns: { lat: number; lng: number }[]): Promise<Spot[]> {
  const grounds = [{ ...city, radius: CITY_RADIUS }, ...towns.map((t) => ({ ...t, radius: TOWN_RADIUS }))];
  const asks = grounds.map(({ lat, lng, radius }) => {
    const around = `(around:${radius},${lat},${lng})`;
    return `nwr${around}[amenity~"^(${Object.keys(OSM_CATEGORY).join('|')})$"][name];nwr${around}[leisure~"^(${Object.keys(OSM_LEISURE).join('|')})$"][name];`;
  });
  const query = `[out:json][timeout:90];(${asks.join('')});out tags center;`;
  let elements: Element[] | undefined;
  let error = 'unreachable';
  for (const server of OVERPASS) {
    try {
      const res = await fetch(server, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(120_000),
      });
      if (res.ok) elements = ((await res.json()) as { elements?: Element[] }).elements ?? [];
      else error = `overpass ${res.status}`;
    } catch {
      // no answer, or not JSON (a busy server's error page): the next one
    }
    if (elements) break;
  }
  if (!elements) throw new Error(error);
  return elements.flatMap((el): Spot[] => {
    const at = el.center ?? (el.lat != null && el.lon != null ? { lat: el.lat, lon: el.lon } : null);
    const t = el.tags ?? {};
    // Closed for good is not a place of ours; OSM marks it by moving the tag (disused:amenity), so it simply isn't here.
    if (!at || !t.name) return [];
    const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
    const address = [street, [t['addr:postcode'], t['addr:city']].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    const site = (t.website ?? t['contact:website'] ?? '').trim();
    const website = site ? cleanLink(/^https?:\/\//i.test(site) ? site : `https://${site}`) : undefined;
    const hours = t.opening_hours?.trim();
    return [
      {
        ...{ key: `${el.type}/${el.id}`, name: t.name.trim().slice(0, 80), lat: at.lat, lng: at.lon, ...(address && { address }), category: OSM_CATEGORY[t.amenity] ?? OSM_LEISURE[t.leisure] },
        ...(hours && hours.length <= 300 && { hours }),
        ...(website && { website }),
      },
    ];
  });
}

// --- One read ---

/**
 * Reads one source and hands over what it lists. `force`: also when the page's text did not change, and at once (someone
 * pressed a button); else what it asks the model may wait for a batch (convex/batch.ts), and the hourly reads in between do nothing.
 */
export const read = patient(
  'finder:read',
  { sourceId: v.id('sources'), force: v.optional(v.boolean()) },
  ({ sourceId, force }) => (force ? null : `read:${sourceId}`),
  async (ctx, { sourceId, force }, job): Promise<void> => {
    const s: SourceRead = await ctx.runQuery(internal.finder.source, { sourceId });
    const at = await job.once('at', async () => Date.now());
    // Deleted, switched off, or read well by someone else while this one waited: its page is the older one.
    if (!s || (job.resumed && (!s.active || (s.okAt ?? 0) > at))) return;
    await ctx.runMutation(internal.finder.working, { sourceId, step: 'read' });
    try {
      if (s.kind === 'osm') {
        await ctx.runMutation(internal.finder.ingestSpots, { sourceId, spots: await overpass(s.city, s.towns), at });
        return;
      }
      // Google Maps: one search after the other, each its own action (convex/maps.ts), then the place panels.
      if (s.kind === 'maps') return void (await ctx.scheduler.runAfter(0, internal.maps.search, { sourceId, at, step: 0, count: 0 }));
      // A cinema's own feed (convex/cinema.ts): films become the programme, special screenings come back here as facts.
      if (cinestarOf(s.url ?? '')) return void (await readCinema(ctx, s, at, CITY_TZ, job));
      // An Instagram account (lib/instagram.ts): its latest posts become the page. The pictures are only read when a
      // post or a caption is new, so an unchanged account costs one call to Meta and none to the model.
      const handle = instagramHandle(s.url ?? '');
      const { meter, once } = job;
      const memory: Memory = await once('memory', () => ctx.runQuery(internal.ai.recall, { task: 'listing', sourceId, placeId: s.placeId }));
      // The rules "Weglassen: …"; `s.notes` and `s.skip` are empty once `ai.moveNotes` ran, and hold until then.
      const leave = [...(memory.skip ?? []), ...(s.skip ?? [])];
      // A page that did not change is not read again, except when an event it lists further out has come into the window.
      const due = !!s.nextAt && s.nextAt < at + AHEAD;
      let got: { body: string | null; url: string; seen?: string };
      if (handle) {
        const posts = await once('posts', () => instagramPosts(handle, at));
        const seen = await sha(`ig1:${s.notes ?? ''}|${leave.join('|')}|${JSON.stringify(posts.map((p) => [p.id, p.caption]))}${memory.key}`);
        if (seen === s.hash && !force && !due) return void (await ctx.runMutation(internal.finder.unchanged, { sourceId, at }));
        got = { body: postsHtml(posts, await settle(posts.map((p) => flyerText(p.images, meter)))), url: s.url ?? '', seen };
      } else {
        got = await once('page', async () => {
          const fetched = await page(s.url ?? '');
          return { body: await htmlOf(fetched.res), url: fetched.url };
        });
      }
      const body = got.body;
      if (body === null) throw new Error('unreachable');

      // The page's own preview picture is the site's, not an event's: never taken for one (`detail` below).
      const siteImage = handle || isIcal(body) ? undefined : readPreview(body, got.url).image;
      const notes = handle ? [INSTAGRAM_NOTE, s.notes].filter(Boolean).join('\n') : s.notes;
      const read = await readPage(body, got.url, { notes, skip: leave, today: localDate(at, CITY_TZ), last: force || due || handle ? undefined : s.hash, memory, meter });
      const { facts, reader, dropped, unchanged } = read;
      const hash = got.seen ?? read.hash;
      if (unchanged) return void (await ctx.runMutation(internal.finder.unchanged, { sourceId, at }));
      // What the admins discarded here by a word ("Parkscheine") also holds for what code reads: a title with that word is left out.
      const wanted = uniqueFacts(facts).filter((f) => f.startsAt > at - 6 * HOUR && f.title.length >= 2 && !leftOut(f.title, leave));
      const upcoming = wanted.filter((f) => f.startsAt < at + AHEAD);
      const taken = upcoming.slice(0, MAX_FACTS);
      // Listed but not taken in (moved past the window, or past the cap): still on the page, so not "Verschwunden".
      const listed = wanted.filter((f) => !taken.includes(f)).map((f) => f.key).slice(0, 2000);
      // Before anything goes live: is it one public event, is its date plausible, is its category sure (convex/judge.ts).
      // A post's words are Meta's and not kept (lib/instagram.ts), so the gate, which quotes, does not see them.
      const judged = await gateFacts(ctx, s, taken, handle ? '' : read.text || (reader === 'jsonld' ? pageText(body) : ''), job, at);
      await ctx.runMutation(internal.finder.ingest, { sourceId, facts: taken, judged, reader, hash, dropped, later: wanted.length - upcoming.length, nextAt: wanted[upcoming.length]?.startsAt, listed, siteImage, at, now: force });
    } catch (e) {
      if (isLater(e)) {
        await ctx.runMutation(internal.finder.working, { sourceId }); // nothing is being read while it waits
        throw e;
      }
      console.warn(`finder: ${s.name} failed`, e);
      const { code, detail } = errorParts(e);
      await ctx.runMutation(internal.finder.failed, { sourceId, error: code, detail, at });
    }
  },
);

/**
 * Once per found event: what its listing left out. The event's own page (`url`, when the source links one) is read by
 * code (structured data, preview picture) and by the model, which also judges the ages it suits best; an event without
 * a page gets only that judgement. Nothing here overwrites a field the event already has (`setDetail`).
 * `not`: the listing page's preview picture, which is the site's and not this event's. `summarize`: a new draft without
 * a description: the model also sums the page up in its own words (code-read listings bring no summary of their own).
 * An event tonight or tomorrow, and a second try, do not wait for a batch.
 */
export const detail = patient(
  'finder:detail',
  { eventId: v.id('events'), title: v.string(), startsAt: v.number(), url: v.optional(v.string()), creator: v.string(), not: v.optional(v.string()), summarize: v.optional(v.boolean()), split: v.optional(v.boolean()), attempt: v.optional(v.number()) },
  ({ eventId, startsAt, url = '', attempt }) => (attempt || soon(startsAt) ? null : `detail:${eventId}:${url}`),
  async (ctx, { eventId, title, startsAt, url, creator, not, summarize, split, attempt = 0 }, job): Promise<void> => {
    // An Instagram post is no page of its own for us: its picture is not ours to take (Meta's terms), and guests get a login wall.
    const { html, base } = await job.once('page', async () => {
      const got = url && !isInstagram(url) ? await pageHtml(url) : null;
      return { html: got?.html ?? null, base: got?.url ?? url ?? '' };
    });
    const day = localDate(startsAt, CITY_TZ);
    // The page's own structured data names the event best: the one of that day, or the only one.
    const lds = html ? jsonLdEvents(html, CITY_TZ) : [];
    const own = lds.find((f) => localDate(f.startsAt, CITY_TZ) === day) ?? (lds.length === 1 ? lds[0] : undefined);
    const preview = html ? readPreview(html, base).image : undefined;
    const [text, markup] = html ? [pageText(html), pageMarkup(html, base).slice(0, MAX_MARKUP)] : ['', ''];

    let said: ReturnType<typeof detailFacts> = {};
    let parts: ReturnType<typeof saidParts>; // the title's parts, when the title backs them (lib/subtitle.ts)
    let busy = false;
    let paused = false; // the cap or a switch: asked again tomorrow, as this read comes only once
    let asked = false; // the model answered: a summary it left out is its own "none", not a failed read
    if (env.ANTHROPIC_API_KEY) {
      try {
        const input = `EVENT: ${title}, on ${day}\n\nTEXT:\n${markup || '(this event has no page of its own)'}`;
        const sum = summarize && !!markup; // without a page there is nothing to sum up, and no extra words are paid for
        const schema = sum ? SUMMARY_SCHEMA : DETAIL_SCHEMA;
        // Something it said that the page does not back (`extras` dropped it): the next tier reads the page.
        const ok = (d: Detail) => {
          const c = detailFacts(d, text, markup, base);
          return !markup || ![d.ticketUrl && !c.ticketUrl, d.image && !c.image, d.free && !c.isFree, d.ageMin != null && c.ageMin === undefined, (d.priceMin ?? d.priceMax) != null && c.priceMin === undefined && !c.isFree].some(Boolean);
        };
        const raw = await ask<Detail>(ctx, 'detail', [DETAIL_PROMPT, split && SPLIT_RULE, sum && SUMMARY_RULE].filter(Boolean).join('\n'), input, split ? { ...schema, properties: { ...schema.properties, ...SPLIT_PROPS } } : schema, { ok, eventId, job });
        said = detailFacts(raw, text, markup, base);
        if (split) parts = saidParts(title, raw.name, raw.subtitle, (await job.once(`cuts:${eventId}`, (): Promise<Memory> => ctx.runQuery(internal.ai.recall, { task: 'detail', eventId }))).cuts);
        asked = true;
      } catch (e) {
        if (isLater(e)) throw e;
        busy = /ai (429|5\d\d)/.test(String(e));
        paused = isPaused(e);
        console.warn(`finder: detail of "${title}" failed`, e);
      }
    }
    const image = own?.image ?? (preview && preview !== not && preview.length <= 500 && preview.startsWith('https://') ? preview : said.image);
    await ctx.runMutation(internal.finder.setDetail, {
      eventId,
      creator: (image === own?.image && own?.imageCredit) || creator,
      pageUrl: base || undefined,
      image,
      ageMin: own?.ageMin ?? said.ageMin,
      ticketUrl: own?.ticketUrl ?? said.ticketUrl,
      ...(own?.isFree !== undefined ? { isFree: own.isFree, priceMin: own.priceMin, priceMax: own.priceMax } : { isFree: said.isFree, priceMin: said.priceMin, priceMax: said.priceMax }),
      fitAgeMin: said.fitAgeMin,
      fitAgeMax: said.fitAgeMax,
      categories: said.categories,
      description: summarize ? said.description : undefined,
      ...(parts && { split: { title, ...parts } }),
      // Who gave each value (lib/facts.ts): the page's own data, or the model reading the page.
      from: { picture: by(image !== said.image || image === own?.image), age: by(own?.ageMin !== undefined), ticketUrl: by(!!own?.ticketUrl), price: by(own?.isFree !== undefined) },
      noText: summarize && asked && !said.description ? (markup ? 'none:ai' : 'none:source') : undefined, // no page of its own: nothing to sum up
    });
    const again = { eventId, title, startsAt, url, creator, not, summarize, split };
    if (busy && attempt < 2) await ctx.scheduler.runAfter(DETAIL_RETRY, internal.finder.detail, { ...again, attempt: attempt + 1 });
    if (paused && startsAt > nextDay()) await ctx.scheduler.runAt(nextDay(), internal.finder.detail, { ...again, attempt });
  },
);

const by = (page: boolean) => (page ? 'source' : 'ai');

/**
 * Fills the gaps of a found event, and only the gaps: what the listing said, or an admin entered meanwhile, stays.
 * `description` (the model's draft) only into a draft still waiting for review that has none: an admin approves it with
 * the event, so nothing here ever puts words live.
 */
export const setDetail = internalMutation({
  args: {
    ...{ eventId: v.id('events'), creator: v.string(), pageUrl: v.optional(v.string()), image: v.optional(v.string()) },
    ...{ ageMin: v.optional(v.number()), ticketUrl: v.optional(v.string()), isFree: v.optional(v.boolean()), priceMin: v.optional(v.number()), priceMax: v.optional(v.number()) },
    ...{ fitAgeMin: v.optional(v.number()), fitAgeMax: v.optional(v.number()), description: v.optional(v.string()), categories: v.optional(v.array(v.string())) },
    ...{ from: v.optional(v.record(v.string(), v.string())), noText: v.optional(v.string()) }, // origins: who gave picture, age, ticketUrl, price; why there is no text
    split: v.optional(v.object({ title: v.string(), name: v.string(), subtitle: v.optional(v.string()) })), // the model's parts of the written `title`
  },
  handler: async (ctx, { eventId, creator, pageUrl, image, ageMin, ticketUrl, isFree, priceMin, priceMax, fitAgeMin, fitAgeMax, description, categories, from, noText, split }) => {
    const e = await ctx.db.get(eventId);
    if (!e) return;
    const noPicture = !e.imageId && !e.imageUrl && !e.imageHidden; // else someone gave it one, or wants none
    const noPrice = !e.isFree && e.priceMin === undefined;
    // What the event's page states wins over the house rule for a night at a bar or club (`nightAge`).
    const place = e.placeId ? await ctx.db.get(e.placeId) : null;
    const age = ageMin ?? nightAge(place);
    const noAge = e.ageMin === undefined || (ageMin !== undefined && e.ageMin === nightAge(place));
    // The model's split replaces the code's, only while the title still reads as the source wrote it and no person set it.
    const cut = !!split && !['venue', 'admin'].includes(e.origins?.title ?? '') && titleIs(e, split) && (e.title !== split.name || e.subtitle !== split.subtitle);
    const patch = {
      ...(cut && { title: split.name, subtitle: split.subtitle }),
      ...(image && pageUrl && noPicture && { imageUrl: image, imageCredit: { creator, pageUrl } }),
      ...(age !== undefined && age !== e.ageMin && noAge && (e.ageMax === undefined || age <= e.ageMax) && { ageMin: age }),
      ...(ticketUrl && !e.ticketUrl && { ticketUrl }),
      ...(noPrice && (isFree ? { isFree: true } : priceMin !== undefined && { priceMin, priceMax: priceMax ?? priceMin })),
      ...((fitAgeMin ?? fitAgeMax) !== undefined && e.fitAgeMin === undefined && e.fitAgeMax === undefined && { fitAgeMin, fitAgeMax }),
      ...(description && e.status === 'draft' && e.review === 'pending' && !e.description && { description }),
      ...(categories?.length && e.categories.length === 0 && { categories }), // neither the listing nor the source said any
    };
    const origins = {
      ...('imageUrl' in patch && { picture: from?.picture ?? 'source' }),
      ...('ageMin' in patch && { age: ageMin === undefined ? 'default' : (from?.age ?? 'ai') }),
      ...('ticketUrl' in patch && { ticketUrl: from?.ticketUrl ?? 'ai' }),
      ...(('isFree' in patch || 'priceMin' in patch) && { price: from?.price ?? 'ai' }),
      ...('categories' in patch && { categories: 'ai' }),
      ...('description' in patch ? { description: 'ai' } : noText && !e.description && { description: noText }),
    };
    if (Object.keys(patch).length + Object.keys(origins).length === 0) return;
    await ctx.db.patch(eventId, { ...patch, ...(Object.keys(origins).length > 0 && { origins: { ...e.origins, ...origins } }) });
    if ('description' in patch) await translateLater(ctx, 'events', eventId, false);
    if ('imageUrl' in patch) await mirrorImages(ctx, [{ table: 'events', id: eventId }]);
  },
});

/**
 * Once per place that has a website (docs/tech/FINDS.md "Places"): its picture, its hours when we have none, every other
 * fact it states that is still open (`siteFill`), a description in our words when nobody runs the place here, and the
 * page where it lists its events, which becomes a source of its own. A site that cannot be read is not asked again.
 * A busy model fails the read: the next OpenStreetMap run asks again.
 */
export const website = patient(
  'finder:website',
  { placeId: v.id('places'), name: v.string(), url: v.string() },
  ({ placeId }) => `site:${placeId}`,
  async (ctx, { placeId, name, url }, job): Promise<void> => {
    const site = await readSite(ctx, job, { name, url, placeId, wantsText: () => ctx.runQuery(internal.finder.wantsText, { placeId }) });
    await ctx.runMutation(internal.finder.setWebsite, { placeId, ...site });
  },
);

type SiteRead = Omit<Infer<typeof foundSiteV>, 'of' | 'at' | 'image'> & { image?: string };
/** A venue's website, read (`website`, `foundSite`). A site that cannot be read answers with its address alone. */
async function readSite(ctx: ActionCtx, job: Job, { name, url, placeId, wantsText }: { name: string; url: string; placeId?: Id<'places'>; wantsText: () => Promise<boolean> }): Promise<SiteRead> {
  const got = await job.once('page', () => pageHtml(url));
  const html = got?.html;
  if (!got || !html) return { url };
  let asked = false; // the model answered: hours it left out are its own "none", not a failed read
  const preview = readPreview(html, got.url).image;
  const image = preview && preview.length <= 500 && preview.startsWith('https://') && !/logo|icon|favicon/i.test(preview) ? preview : undefined;
  const [text, markup] = [pageText(html), pageMarkup(html, got.url).slice(0, MAX_MARKUP)];
  let said: ReturnType<typeof websiteFacts> = {};
  let kind: string | undefined;
  let facts: ReturnType<typeof siteSaid> = {};
  let description: string | undefined;
  try {
    const raw = await ask<{ openingHours?: string; eventsOnly?: string; eventsUrl?: string; kind?: string; facts?: unknown }>(ctx, 'site', WEBSITE_PROMPT, `VENUE: ${name}\nTHIS PAGE: ${got.url}\n\nTEXT:\n${markup}`, WEBSITE_SCHEMA, { placeId, job });
    said = websiteFacts(raw, text, markup, got.url);
    facts = siteSaid(raw.facts, text, markup, got.url);
    kind = PLACE_KINDS.find((k) => k === raw.kind);
    asked = true;
    if (await job.once('text', wantsText)) {
      const input = draftInput({ kind: 'place', title: name, categories: facts.categories ?? (kind ? [kind] : []), site: text, lang: 'de' });
      // Without a text the rest still counts: a switched off or failed draft must not cost the facts.
      const draft = await ask(ctx, 'draft', DRAFT_PROMPT, input, DRAFT_SCHEMA, { placeId, job, ok: (a) => !!ownText(a, text) }).catch((e) => {
        if (isLater(e)) throw e;
        console.warn(`finder: no description for "${name}"`, e);
      });
      description = ownText(draft, text) ?? undefined;
    }
  } catch (e) {
    if (/ai (429|5\d\d)/.test(String(e)) || isPaused(e) || isLater(e)) throw e;
    console.warn(`finder: website of "${name}" not read by the model`, e);
  }
  // A source only for a page that really lists events: it is read every hour from then on.
  let eventsUrl = said.eventsUrl;
  if (eventsUrl) {
    const page = eventsUrl === got.url ? html : await fetchChecked(eventsUrl, BROWSER).then((r) => (r?.res.ok ? htmlOf(r.res) : null)).catch(() => null);
    if (!page || !listsEvents(page, CITY_TZ, eventsUrl)) eventsUrl = undefined;
  }
  return { url: got.url, image, hours: said.hours, eventsUrl, kind, asked, facts, description };
}

// --- A found place's website, read while it waits in the Eingang (owner, 2026-12-29: "show such things instantly") ---

const FOUND_SITES = 15; // an hour, in batches: the oldest questions first, as the Eingang lists them; an opened card's is read at once
const websiteOf = (f: Doc<'finds'>) => (f.fix?.website !== undefined ? f.fix.website : f.spot?.website) ?? undefined;
/** Its website as read, unless an admin corrected the address since. */
export const siteOf = (f: Doc<'finds'>) => (f.site && f.site.of === websiteOf(f) ? f.site : undefined);
/** The address of a waiting place's website, while nobody read it. */
export const unread = (f: Doc<'finds'> | null) => (f?.ask === 'new' && f.spot && !siteOf(f) ? websiteOf(f) : undefined);

export const readFoundSites = internalMutation({
  args: {},
  handler: async (ctx) => {
    const waiting = await ctx.db
      .query('finds')
      .withIndex('by_ask', (q) => q.eq('ask', 'new'))
      .take(1000);
    for (const [i, f] of waiting.filter(unread).slice(0, FOUND_SITES).entries()) await ctx.scheduler.runAfter(i * GAP_MS, internal.finder.foundSite, { findId: f._id });
  },
});

export const unreadSite = internalQuery({
  args: { findId: v.id('finds'), admin: v.optional(v.boolean()) },
  handler: async (ctx, { findId, admin }) => {
    if (admin) await requireAdmin(ctx);
    const f = await ctx.db.get(findId);
    const url = unread(f);
    return url ? { url, name: f!.fix?.name ?? f!.spot!.name } : null;
  },
});

export const foundSite = patient(
  'finder:foundSite',
  { findId: v.id('finds') },
  ({ findId }) => `found:${findId}`,
  (ctx, { findId }, job) => readFoundSite(ctx, findId, job),
);

async function readFoundSite(ctx: ActionCtx, findId: Id<'finds'>, job: Job): Promise<void> {
  const f: { url: string; name: string } | null = await job.once('find', () => ctx.runQuery(internal.finder.unreadSite, { findId }));
  if (!f) return;
  // Nobody runs it here yet, so it gets a text.
  const { image, ...site }: SiteRead = await readSite(ctx, job, { ...f, wantsText: async () => true });
  // Clients load only copies.
  const storageId = image ? await copy(ctx, image).catch(() => null) : null;
  const kept: boolean = await ctx.runMutation(internal.finder.keepFoundSite, { findId, site: { ...site, of: f.url, at: Date.now(), ...(image && storageId && { image: { url: image, storageId } }) } });
  if (!kept && storageId) await ctx.storage.delete(storageId);
}

/** False: answered, corrected or read meanwhile. */
export const keepFoundSite = internalMutation({
  args: { findId: v.id('finds'), site: foundSiteV },
  handler: async (ctx, { findId, site }) => {
    const f = await ctx.db.get(findId);
    if (!f || unread(f) !== site.of) return false;
    if (f.site?.image) await ctx.storage.delete(f.site.image.storageId); // of the address it had before
    await ctx.db.patch(findId, { site });
    return true;
  },
});

/** An admin opened the card of a found place whose website nobody read yet: read now. Throws the reason when it cannot be. */
export const readFound = action({
  args: { findId: v.id('finds') },
  handler: async (ctx, { findId }): Promise<void> => {
    if (!(await ctx.runQuery(internal.finder.unreadSite, { findId, admin: true }))) return;
    await readFoundSite(ctx, findId, plain(ctx)).catch((e) => {
      if (!isPaused(e)) console.warn('finder: found website not read', e);
      throw new ConvexError(isPaused(e) ? errorParts(e).code : 'site unread');
    });
  },
});

/** A place nobody runs here, without a text: one with its own people gets theirs from them, or from the draft they take over (convex/draftPage.ts). */
const lacksText = (p: Doc<'places'>) => !p.description && !['venue', 'admin'].includes(p.origins?.description ?? '');
const isOurs = async (ctx: QueryCtx, p: Doc<'places'>) => !p.organizerId || !!(await ctx.db.get(p.organizerId))?.isHouse;
export const wantsText = internalQuery({
  args: { placeId: v.id('places') },
  handler: async (ctx, { placeId }): Promise<boolean> => {
    const p = await ctx.db.get(placeId);
    return !!p && lacksText(p) && (await isOurs(ctx, p));
  },
});

/** What `website` found, into the place's gaps only; the events page becomes a source unless the place or the page has one. */
export const setWebsite = internalMutation({
  args: { placeId: v.id('places'), url: v.string(), image: v.optional(v.string()), hours: v.optional(hoursV), eventsUrl: v.optional(v.string()), kind: v.optional(v.string()), asked: v.optional(v.boolean()), facts: v.optional(siteSaidV), description: v.optional(v.string()) },
  handler: async (ctx, { placeId, image, ...site }) => {
    const p = await ctx.db.get(placeId);
    if (p) await applySite(ctx, p, { ...site, ...(image && { image: { url: image } }) });
  },
});

/** Also at "Aufnehmen", with what was read while the place waited (convex/finds.ts `decide`). */
export async function applySite(ctx: MutationCtx, p: Doc<'places'>, { url, image, hours, eventsUrl, kind, asked, facts, description }: Omit<SiteRead, 'image'> & { image?: { url: string; storageId?: Id<'_storage'> } }) {
  const placeId = p._id;
  const noPicture = !p.imageId && !p.imageUrl && !p.imageHidden;
  const ours = await isOurs(ctx, p);
  const fill = {
    ...siteFill(p, { ...siteKinds(p.categories, { facts, kind }), ...(!ours && { awareness: undefined }) }), // a claimed place makes its awareness promises itself
    ...(description && ours && lacksText(p) && { description, descriptionAlt: undefined }),
  };
  // The setting or price level it only bears out is the model's answer too.
  const filled = [...touched(p, { ...p, ...fill }), ...(['setting', 'priceLevel'] as const).filter((f) => f in fill), ...('awarenessPending' in fill ? ['awareness'] : [])];
  await ctx.db.patch(placeId, {
    ...fill,
    ...(fill.address && { townId: await townIdFor(ctx, p.cityId, fill.address) }),
    websiteAt: Date.now(),
    websiteKind: kind, // a main kind the page has no words for is not applied: admins see it next to the place's categories (finds.foundPlaces)
    ...(image && noPicture && { imageUrl: image.url, imageCredit: { creator: p.name, pageUrl: url }, ...(image.storageId && { imageCopyId: image.storageId }) }),
    ...(hours && !p.hours && { hours }),
    // Hours read off the site are the model's; none found there is the model's "none" (lib/facts.ts `Mark`).
    origins: { ...marked(p.origins, filled, 'ai'), ...(!p.hours && (hours || asked) && { hours: hours ? 'ai' : 'none:ai' }) },
  });
  if ('description' in fill) await ctx.scheduler.runAfter(0, internal.descriptions.translate, { table: 'places', id: placeId });
  if (image && noPicture) await mirrorImages(ctx, [{ table: 'places', id: placeId }]);
  if (eventsUrl) await addSource(ctx, p, eventsUrl);
}

/** The page where a Place lists its events becomes its source and is read, unless the Place or the page has one. */
export async function addSource(ctx: MutationCtx, p: Doc<'places'>, url: string) {
  const sources = await ctx.db
    .query('sources')
    .withIndex('by_city', (q) => q.eq('cityId', p.cityId))
    .take(500);
  if (sources.some((s) => s.url === url || s.placeId === p._id)) return;
  // Paused never, published never: its events wait in the queue like every other source's (`auto` is the admins' switch).
  const sourceId = await ctx.db.insert('sources', { cityId: p.cityId, kind: 'web', name: p.name.slice(0, 60), url, placeId: p._id, categories: [], active: true, auto: false, fails: 0 });
  await ctx.scheduler.runAfter(0, internal.finder.read, { sourceId });
  await tellFinds(ctx, `Neue Quelle: ${p.name} zeigt Events auf seiner Seite.`, false);
}

export const unchanged = internalMutation({
  args: { sourceId: v.id('sources'), at: v.number() },
  handler: async (ctx, { sourceId, at }) => {
    const s = await ctx.db.get(sourceId);
    if (!s || (s.okAt ?? 0) > at) return;
    // The page that lost its events, still the same: still broken, and the model was not asked again to learn it.
    if (s.count === 0 && !s.later && (await lostEvents(ctx, s, at))) await readFailed(ctx, s, at, 'no events');
    else await readOk(ctx, s, { checkedAt: at });
  },
});

/**
 * Did this source bring an event that is still to come? Then a page that lists none any more is broken (or we misread
 * it); without one, simply nothing is on. A day of grace: pages drop what is about to start.
 */
async function lostEvents(ctx: MutationCtx, s: Doc<'sources'>, at: number) {
  const finds = await ctx.db
    .query('finds')
    .withIndex('by_source_seen', (q) => q.eq('sourceId', s._id))
    .order('desc')
    .take(500);
  for (const f of finds) {
    if (f.quiet || !f.eventId || !((f.fact?.startsAt ?? 0) > at + DAY)) continue;
    const e = await ctx.db.get(f.eventId);
    if (e && ['published', 'draft'].includes(e.status) && e.startsAt > at + DAY) return true;
  }
  return false;
}

/**
 * A read that went wrong: the source keeps the code and the error's own words for the Quellen screen, and admins hear
 * it in words at once (owner, 2026-12-18: "tell me exactly what went wrong"), when it starts and when the code changes
 * (a page that did not answer: from the second time on, `isAlarm`);
 * at most one such push per source an hour. Our own stop (`isPaused`) is no failure: nothing is counted, nobody is told,
 * the source says why it waits and is read again at the next round.
 */
export async function readFailed(ctx: MutationCtx, s: Doc<'sources'>, at: number, code: string, detail?: string) {
  if (isPaused(code)) return void (await ctx.db.patch(s._id, { checkedAt: at, work: undefined, ...(s.fails === 0 && { error: code, errorDetail: undefined }) }));
  const search = mayRepair(s, code, at);
  await ctx.db.patch(s._id, { checkedAt: at, fails: s.fails + 1, error: code, errorDetail: detail, work: undefined, ...(search && { repairAt: at }) });
  if (search) await ctx.scheduler.runAfter(0, internal.repair.find, { sourceId: s._id });
  if (isAlarm(code, s.fails + 1) && (!isAlarm(s.error ?? '', s.fails) || s.error !== code) && (await tryHit(ctx, `source-fail:${s._id}`, 1, HOUR))) await tellFinds(ctx, `Quelle „${s.name}“: ${problemText(code, detail)}`, true);
}

/** A read that worked: the problem is cleared, and admins who were told about it hear that it reads again. */
export async function readOk(ctx: MutationCtx, s: Doc<'sources'>, patch: Partial<Doc<'sources'>> & { checkedAt: number }) {
  await ctx.db.patch(s._id, { ...patch, okAt: patch.checkedAt, fails: 0, error: undefined, errorDetail: undefined, work: undefined });
  if (isAlarm(s.error ?? '', s.fails)) await tellFinds(ctx, `Quelle „${s.name}“ lässt sich wieder lesen.`, true);
}

export const failed = internalMutation({
  args: { sourceId: v.id('sources'), error: v.string(), detail: v.optional(v.string()), at: v.number() },
  handler: async (ctx, { sourceId, error, detail, at }) => {
    const s = await ctx.db.get(sourceId);
    if (s) await readFailed(ctx, s, at, error, detail);
  },
});

/**
 * What a read does right now, on its source for the Quellen tile (schema `sources.work`); no `step`: done. `keep`: the
 * counts of the Maps panels' round stay (`done`, `total`, `failed`), only the step and its name change.
 */
export const working = internalMutation({
  args: { sourceId: v.id('sources'), step: v.optional(v.string()), name: v.optional(v.string()), done: v.optional(v.number()), total: v.optional(v.number()), keep: v.optional(v.boolean()) },
  handler: async (ctx, { sourceId, step, name, done, total, keep }) => {
    const s = await ctx.db.get(sourceId);
    if (!s || (keep && (!s.work?.total || s.work.step === 'search'))) return; // a panel of a round the tile no longer counts (a new read began)
    const counts = keep && s.work ? { done: s.work.done, total: s.work.total, failed: s.work.failed } : { done, total };
    await ctx.db.patch(sourceId, { work: step ? { ...counts, step, ...(name && { name: name.slice(0, 80) }), at: Date.now() } : undefined });
  },
});

export const ingest = internalMutation({
  args: { sourceId: v.id('sources'), facts: v.array(factV), judged: v.optional(v.array(v.object({ key: v.string(), gate: gateV, category: v.optional(guessV) }))), reader: v.string(), hash: v.optional(v.string()), dropped: v.optional(v.number()), later: v.optional(v.number()), nextAt: v.optional(v.number()), listed: v.optional(v.array(v.string())), siteImage: v.optional(v.string()), at: v.number(), now: v.optional(v.boolean()) },
  handler: async (ctx, { sourceId, facts, judged, reader, hash, dropped, later, nextAt, listed, siteImage, at, now }) => {
    const s = await ctx.db.get(sourceId);
    if (!s || (s.okAt ?? 0) > at) return; // a newer page was taken in meanwhile: this one would undo it
    if (facts.length === 0 && !later && (await lostEvents(ctx, s, at))) {
      // Its events are still to come and it lists none: broken, not empty, and nothing is marked as gone. The hash is
      // kept all the same: the model is asked again when the page changes, not every hour (`unchanged`).
      await ctx.db.patch(sourceId, { hash, count: 0, later: undefined, nextAt: undefined, dropped: dropped || undefined });
      await readFailed(ctx, s, at, 'no events');
      return;
    }
    const places = await allPlaces(ctx, [{ _id: s.cityId }]);
    let [asked, urgent, published] = [0, 0, 0];
    // One object for the whole read: takeFact counts the detail reads it schedules on it, and collects its new events.
    const source = { ...s, siteImage, reader, now, fresh: [] as { table: 'events'; id: Id<'events'> }[] };
    if (siteImage !== s.siteImage) await ctx.db.patch(sourceId, { siteImage });
    const words = new Map(judged?.map(({ key, ...word }) => [key, word]));
    for (const f of facts) {
      const got = await takeFact(ctx, source, f, places, words.get(f.key));
      asked += Number(got.asked);
      urgent += Number(got.urgent);
      published += Number(got.published);
    }
    await pictureLater(ctx, source.fresh);
    const gone = facts.length > 0 ? await markGone(ctx, s, at, listed) : { gone: 0, urgent: 0 };
    await readOk(ctx, s, { checkedAt: at, count: facts.length, reader, hash, dropped: dropped || undefined, later: later || undefined, nextAt });
    const n = asked + gone.gone;
    if (asked > 0) await ctx.scheduler.runAfter(0, internal.judge.run, { now }); // the pairs it asked about, and what the gate did not see
    if (n > 0) await tellFinds(ctx, `${s.name}: ${n} ${n === 1 ? 'neuer Fund wartet' : 'neue Funde warten'}.`, urgent + gone.urgent > 0);
    if (published > 0) console.log(`finder: ${s.name} published ${published} on its own`);
  },
});

export const ingestSpots = internalMutation({
  args: { sourceId: v.id('sources'), spots: v.array(spotV), at: v.number() },
  handler: async (ctx, { sourceId, spots, at }) => {
    const s = await ctx.db.get(sourceId);
    if (!s) return;
    if (spots.length === 0) {
      await readFailed(ctx, s, at, 'no places');
      return;
    }
    const places = await allPlaces(ctx, [{ _id: s.cityId }]);
    const pending = await pendingPlaces(ctx, s.cityId);
    const tombs = await tombsOf(ctx, s.cityId);
    let [asked, added] = [0, 0];
    for (const spot of spots) {
      // A Place we deleted for good (the bin, docs/tech/BIN.md): remembered as a quiet find, never taken in again.
      if (wasPurged(spot, tombs) && !(await ctx.db.query('finds').withIndex('by_source_key', (q) => q.eq('sourceId', s._id).eq('key', spot.key)).first())) {
        await ctx.db.insert('finds', { cityId: s.cityId, sourceId: s._id, key: spot.key, spot, seenAt: Date.now(), quiet: true });
        continue;
      }
      const did = await takeSpot(ctx, s, spot, places, pending);
      places.push(...(did === 'added' ? await ctx.db.query('places').order('desc').take(1) : [])); // so a second spot of the same bar matches it
      asked += Number(did === 'asked');
      added += Number(did === 'added');
    }
    const gone = await markGone(ctx, s, at);
    await readOk(ctx, s, { checkedAt: at, count: spots.length, reader: 'osm' });
    const n = asked + gone.gone;
    const news = [added > 0 && `${added} ${added === 1 ? 'Place' : 'Places'} neu aufgenommen`, n > 0 && `${n} ${n === 1 ? 'Place wartet' : 'Places warten'}`].filter(Boolean);
    if (news.length > 0) await tellFinds(ctx, `OpenStreetMap: ${news.join(', ')}.`, false);
  },
});
