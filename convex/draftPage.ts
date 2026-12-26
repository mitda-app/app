// "The page in one go" (docs/tech/MANAGE.md): a Place's people name their website or Instagram, and its page is drafted
// from it: hours, kind, description, a picture, the next events. Each fact lands on the draft as it is read; nothing is
// public before they take it over (`take`), and the hours not before their own "Stimmt so" (owner, 2026-12-21).
// It reads with what the finder has (finder.ts, maps.ts, lib/instagram.ts) and saves through the venue's own patch.
import type { FunctionArgs } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type ActionCtx, type MutationCtx, type QueryCtx } from './_generated/server';
import { ask, metered } from './ai';
import { addSource, BROWSER, htmlOf, PLACE_KINDS, WEBSITE_PROMPT, WEBSITE_SCHEMA } from './finder';
import { audit, needsReview } from './lib/access';
import { signals } from './lib/awareness';
import { DRAFT_PROMPT, DRAFT_SCHEMA, draftInput, ownText } from './lib/describe';
import { checkDescription } from './lib/description';
import { comingUp, DRAFT_FACTS, draftHas as has, MORE_FACTS, labelOf, pictureCandidates, sourceOf, subPages, VOICE_PROPS, VOICE_RULE, type Coming, type DraftFact } from './lib/draftPage';
import { listsEvents, pageMarkup, pageText, siteSaid, uniqueFacts, websiteFacts } from './lib/extract';
import { marked, placeFacts, unsaid } from './lib/facts';
import { fetchChecked } from './lib/fetchChecked';
import { validHours, type Hours } from './lib/hours';
import { flyerText, INSTAGRAM_NOTE, instagramAccount, instagramHandle, postsHtml } from './lib/instagram';
import { readPreview } from './lib/links';
import { checkPhone, checkPriceLevel, checkUrl, labels, placeAges } from './lib/manage';
import { factText, hoursText } from './lib/memory';
import { note, wrote } from './lib/note';
import { VOICE_KEYS } from './lib/profile';
import { hit } from './lib/rateLimit';
import { MAX_MARKUP, readPage } from './lib/reader';
import { errorParts, isPaused } from './lib/sourceProblem';
import { CITY_TZ, DAY, HOUR, localDate, MIN } from './lib/time';
import { patchPlace } from './manage';
import { bestPhotos } from './maps';
import { gatePlace, learnLine } from './profile';
import { hours as hoursV, setting as settingV, siteFields } from './schema';

const PER_HOUR = 6; // each read is up to five asks
const PER_DAY = 10; // per Place: one alone must not use up the day's AI budget for everyone
const GIVE_UP = 5 * MIN; // a read that died must not leave the sheet waiting
const PICTURE_BYTES = 2 * 1024 * 1024;

type Draft = Doc<'placeDrafts'>;
const draftOf = (ctx: QueryCtx, placeId: Id<'places'>) =>
  ctx.db
    .query('placeDrafts')
    .withIndex('by_place', (q) => q.eq('placeId', placeId))
    .first();

/** What the draft leaves alone: what the Place's people or we set by hand is never read over. */
const settledByPeople = (p: Doc<'places'>) => {
  const facts = placeFacts(p, { person: 'venue' });
  // An empty fact a Place may lack is `ok` too, but without an origin: nobody set it.
  return (['hours', 'categories', ...MORE_FACTS, 'description', 'picture'] as const).filter((f) => ((f === 'setting' || f === 'priceLevel') && unsaid(p, f) ? false : (facts[f].state === 'ok' && !!facts[f].origin) || facts[f].state === 'waiting'));
};

/** The draft of a Place's page, for its people. `suggest`: what the field starts with. `draft` null: nothing was read yet. */
export const get = query({
  args: { placeId: v.string() },
  handler: async (ctx, { placeId }) => {
    const access = await gatePlace(ctx, placeId);
    const { place } = access;
    const d = await draftOf(ctx, place._id);
    const instagram = place.pageLinks?.find((l) => instagramHandle(l.url))?.url;
    return {
      name: place.name,
      suggest: place.website ? labelOf(place.website) : instagram ? `@${instagramHandle(instagram)}` : '',
      kept: settledByPeople(place), // theirs already: the draft shows it and leaves it
      hoursWait: !!waitingHours(place), // taken over, but not live without their "Stimmt so"
      review: needsReview(access), // their description and events are looked at first
      draft: d && {
        ...{ label: d.source.label, instagram: !!d.source.handle, reading: d.reading ?? null, error: d.error ?? null, settled: d.settled, from: d.from, opened: d.opened },
        ...{ setting: d.setting ?? null, priceLevel: d.priceLevel ?? null, tags: d.tags ?? null, ageMin: d.ageMin ?? null, ageMax: d.ageMax ?? null, bookingUrl: d.bookingUrl ?? null, phone: d.phone ?? null, awareness: d.awareness ?? null },
        ...{ hours: d.hours ?? null, categories: d.categories ?? null, description: d.description ?? null, pictures: d.pictures ?? [], picture: d.picture ?? null, events: d.events ?? [], noEvents: !!d.noEvents },
      },
    };
  },
});

/** Reads the page or account that was named. What an earlier read found stays; only what is still open is looked for. */
export const start = mutation({
  args: { placeId: v.string(), source: v.string() },
  handler: async (ctx, { placeId, source: raw }) => {
    const access = await gatePlace(ctx, placeId);
    const { user, place } = access;
    const source = sourceOf(raw.slice(0, 500));
    if (!source) throw new ConvexError('bad page');
    if (!access.asAdmin) {
      await hit(ctx, 'page:' + user._id, PER_HOUR, HOUR);
      await hit(ctx, 'pageDay:' + place._id, PER_DAY, DAY);
    }
    const at = Date.now();
    const old = await draftOf(ctx, place._id);
    const fresh = { source, at, by: user._id, reading: source.label, error: undefined };
    if (old) await ctx.db.patch(old._id, { ...fresh, settled: [...new Set([...settledByPeople(place), ...DRAFT_FACTS.filter((f) => has(old, f))])] });
    else await ctx.db.insert('placeDrafts', { placeId: place._id, ...fresh, settled: settledByPeople(place), from: {}, opened: [], was: {} });
    await ctx.scheduler.runAfter(0, internal.draftPage.read, { placeId: place._id, at });
    await ctx.scheduler.runAfter(GIVE_UP, internal.draftPage.put, { placeId: place._id, at, done: true });
    await audit(ctx, access, 'place.draft', { organizerId: place.organizerId, target: place._id, detail: source.label });
  },
});

export const toRead = internalQuery({
  args: { placeId: v.id('places'), at: v.number() },
  handler: async (ctx, { placeId, at }) => {
    const [d, place] = [await draftOf(ctx, placeId), await ctx.db.get(placeId)];
    return d && place && d.at === at ? { name: place.name, source: d.source, open: DRAFT_FACTS.filter((f) => !d.settled.includes(f)) } : null;
  },
});

const coming = v.object({ title: v.string(), startsAt: v.number(), weekly: v.optional(v.literal(true)) });
/** One step of a read: `settle`, the facts it looked for, with what it found. A later read of the same Place has taken over: nothing is written. */
export const put = internalMutation({
  args: {
    ...{ placeId: v.id('places'), at: v.number(), settle: v.optional(v.array(v.string())), from: v.optional(v.string()), reading: v.optional(v.string()) },
    ...siteFields,
    ...{ hours: v.optional(hoursV), categories: v.optional(v.array(v.string())), description: v.optional(v.string()), pictures: v.optional(v.array(v.string())), events: v.optional(v.array(coming)), eventsUrl: v.optional(v.string()) },
    ...{ voice: v.optional(v.string()), address: v.optional(v.string()), done: v.optional(v.boolean()), error: v.optional(v.string()) },
  },
  handler: async (ctx, { placeId, at, settle = [], from, reading, voice, address, done, error, ...found }) => {
    const [d, place] = [await draftOf(ctx, placeId), await ctx.db.get(placeId)];
    if (!d || !place || d.at !== at || d.reading === undefined) return;
    await ctx.db.patch(d._id, {
      ...found,
      ...(found.pictures?.length && { picture: found.pictures[0] }),
      settled: done ? [...DRAFT_FACTS] : [...new Set([...d.settled, ...settle])],
      ...(from && { from: { ...d.from, ...Object.fromEntries(settle.map((f) => [f, from])) } }),
      ...(done ? { reading: undefined, error } : reading && { reading }),
    });
    // Kept as the model's until the Place saves it (lib/note.ts `noteWritten`), like "Entwurf schreiben".
    if (found.description) await wrote(ctx, d.by, 'draft', place.name, found.description);
    if (voice) await learnLine(ctx, placeId, `voice:${voice}`);
    if (address) await learnLine(ctx, placeId, `address:${address}`);
  },
});

type Found = Partial<Omit<FunctionArgs<typeof internal.draftPage.put>, 'placeId' | 'at' | 'settle' | 'done' | 'error'>>;
type Page = { url: string; html: string; text: string; markup: string };

async function pageOf(url: string): Promise<Page | null> {
  const got = await fetchChecked(url, BROWSER).catch(() => null);
  const html = got?.res.ok && (got.res.headers.get('content-type') ?? '').includes('html') ? await htmlOf(got.res) : null;
  return got && html ? { url: got.url, html, text: pageText(html), markup: pageMarkup(html, got.url).slice(0, MAX_MARKUP / 2) } : null;
}

/** The site's first page and the few of its pages that say what we are after. */
async function siteOf(url: string) {
  // Some hosts answer only with the www a person leaves out.
  const home = (await pageOf(url)) ?? (/^https:\/\/www\./.test(url) ? null : await pageOf(url.replace('https://', 'https://www.')));
  if (!home) return null;
  const sub = subPages(home.markup, home.url);
  const [contact, about, gallery] = await Promise.all([sub.contact, sub.about, sub.gallery].map((u) => (u ? pageOf(u) : null)));
  return { home, contact, about, gallery };
}

/**
 * One read: its asks run side by side, and each puts what it found as soon as it has it. The sheet shows them in the
 * draft's order, so `reading` names the page behind the first one still open.
 */
export const read = internalAction({
  args: { placeId: v.id('places'), at: v.number() },
  handler: async (ctx, { placeId, at }) => {
    const todo = await ctx.runQuery(internal.draftPage.toRead, { placeId, at });
    if (!todo) return;
    const { name, source } = todo;
    const wants = (f: DraftFact) => todo.open.includes(f);
    const end = (error?: string) => ctx.runMutation(internal.draftPage.put, { placeId, at, done: true, ...(error && { error }) });
    let paused: string | undefined;
    try {
      const account = source.handle ? await instagramAccount(source.handle, at) : null;
      // An account's own website (its bio links it) says more than its posts: hours, and pictures we may show.
      const linked = account?.website ? sourceOf(account.website) : null;
      const site = source.handle ? (linked && !linked.handle ? await siteOf(linked.url) : null) : await siteOf(source.url);
      if (!site && !account) return void (await end('no page'));
      const posts = account && (wants('events') || wants('description')) ? postsHtml(account.posts, wants('events') ? await Promise.all(account.posts.map((p) => flyerText(p.images, metered(ctx)))) : []) : '';
      const pages = site ? [site.home, site.contact, site.about].filter((p) => p !== null) : [];
      const words = [account?.bio, ...[site?.about, site?.home].flatMap((p) => p?.text ?? []), posts && pageText(posts)].filter(Boolean).join('\n\n');

      const behind: Partial<Record<DraftFact, string>> = { hours: site?.contact?.url ?? site?.home.url, categories: site?.contact?.url ?? site?.home.url, description: site?.about?.url ?? site?.home.url, picture: site?.gallery?.url ?? site?.home.url };
      const left = new Set<DraftFact>(todo.open);
      /** Runs one part; what goes wrong in it only leaves its facts open, the other parts go on. */
      const part = async (facts: DraftFact[], url: string | undefined, run: () => Promise<Found>) => {
        if (!facts.some((f) => left.has(f))) return;
        let found: Found = {};
        try {
          found = await run();
        } catch (e) {
          if (isPaused(e)) paused = errorParts(e).code;
          else console.warn(`draft: ${facts.join(', ')} of "${name}" not read`, e);
        }
        facts.forEach((f) => left.delete(f));
        const next = DRAFT_FACTS.find((f) => left.has(f));
        const reading = next && (behind[next] ? labelOf(behind[next]) : source.label);
        await ctx.runMutation(internal.draftPage.put, { placeId, at, settle: facts, from: url ? labelOf(url) : source.label, ...(reading && { reading }), ...found });
      };

      let eventsUrl: string | undefined;
      const basics = async () => {
        if (!site) {
          const said = await ask<{ kind?: string; address?: string; voice?: string; facts?: unknown }>(ctx, 'site', `${WEBSITE_PROMPT}\n${VOICE_RULE}`, `VENUE: ${name}\nTHIS PAGE: ${source.url}\n\nTEXT:\n${words.slice(0, 30_000)}`, SITE_SCHEMA, { placeId });
          return { ...moreOf(siteSaid(said.facts, words, '', source.url), said.kind), ...voiceOf(said) };
        }
        const all = pages.map((p) => `PAGE ${p.url}\n${p.markup}`).join('\n\n').slice(0, MAX_MARKUP);
        const said = await ask<{ openingHours?: string; eventsOnly?: string; eventsUrl?: string; kind?: string; address?: string; voice?: string; facts?: unknown }>(ctx, 'site', `${WEBSITE_PROMPT}\n${VOICE_RULE}`, `VENUE: ${name}\nTHIS PAGE: ${site.home.url}\n\nTEXT:\n${all}`, SITE_SCHEMA, { placeId });
        const facts = websiteFacts(said, pages.map((p) => p.text).join('\n'), all, site.home.url);
        eventsUrl = facts.eventsUrl;
        // The page that states the hours, for the line above their editor.
        const at = pages.find((p) => websiteFacts({ openingHours: said.openingHours, eventsOnly: said.eventsOnly }, p.text, p.markup, p.url).hours);
        return { ...(wants('hours') && facts.hours && { hours: facts.hours }), ...moreOf(siteSaid(said.facts, pages.map((p) => p.text).join('\n'), all, site.home.url), said.kind), ...voiceOf(said), ...(at && { from: labelOf(at.url) }) };
      };

      // The address is the Place's own already: it could not have signed up without one.
      const moreOf = ({ address: _, ageMin, ageMax, bookingUrl, ...said }: ReturnType<typeof siteSaid>, kind?: string): Found => ({
        ...(wants('categories') && PLACE_KINDS.includes(kind ?? '') && { categories: [kind!] }), // unless the page's own words give more
        ...Object.fromEntries(Object.entries(said).filter(([f]) => wants(f as DraftFact))),
        ...(wants('age') && { ageMin, ageMax }),
        ...(wants('booking') && { bookingUrl }),
      });

      const events = async () => {
        if (account && account.posts.length > 0) {
          const list = await listed(ctx, posts, source.url, placeId, INSTAGRAM_NOTE);
          if (list.length > 0) return { events: list, eventsUrl: source.url, from: source.label };
        }
        if (!site || !eventsUrl) return {};
        const page = eventsUrl === site.home.url ? site.home : await pageOf(eventsUrl);
        if (!page || !listsEvents(page.html, CITY_TZ, page.url)) return {};
        await ctx.runMutation(internal.draftPage.put, { placeId, at, ...(DRAFT_FACTS.find((f) => left.has(f)) === 'events' && { reading: labelOf(page.url) }) });
        const list = await listed(ctx, page.html, page.url, placeId);
        return list.length > 0 ? { events: list, eventsUrl: page.url, from: labelOf(page.url) } : {};
      };

      await Promise.all([
        // The events' page is what the first ask finds.
        part(['hours', 'categories', ...MORE_FACTS], undefined, basics).then(() => part(['events'], undefined, events)),
        part(['description'], behind.description, async () => {
          const said = await ask(ctx, 'draft', DRAFT_PROMPT, draftInput({ kind: 'place', title: name, categories: [], site: words, lang: 'de' }), DRAFT_SCHEMA, { placeId, ok: (a) => !!ownText(a, words) });
          const description = ownText(said, words);
          return description ? { description } : {};
        }),
        part(['picture'], behind.picture, async () => {
          // Instagram's pictures are not ours to copy (Meta's terms), so only the website's are offered.
          const urls = site ? pictureCandidates([site.gallery, site.home, site.about].flatMap((p) => (p ? [{ markup: p.markup, preview: readPreview(p.html, p.url).image }] : []))) : [];
          const { photos } = await bestPhotos(ctx, name, urls.map((url) => ({ url })), (u) => u, PICTURE_BYTES);
          return photos.length > 0 ? { pictures: photos.map((p) => p.url) } : {};
        }),
      ]);
      await end(paused);
    } catch (e) {
      console.warn(`draft: "${name}" not read`, e);
      const { code } = errorParts(e);
      await end(isPaused(e) ? code : source.handle ? 'no account' : 'no page');
    }
  },
});

const SITE_SCHEMA = { ...WEBSITE_SCHEMA, properties: { ...WEBSITE_SCHEMA.properties, ...VOICE_PROPS }, required: [...WEBSITE_SCHEMA.required, ...Object.keys(VOICE_PROPS)] };
const voiceOf = (said: { address?: string; voice?: string }) => ({
  ...((VOICE_KEYS as readonly string[]).includes(said.voice ?? '') && { voice: said.voice }),
  ...(['du', 'ihr', 'sie'].includes(said.address ?? '') && { address: said.address }),
});

/** What a page or the posts list for the coming weeks, by the finder's own reader. */
async function listed(ctx: ActionCtx, html: string, url: string, placeId: Id<'places'>, notes?: string): Promise<Coming[]> {
  const now = Date.now();
  const memory = await ctx.runQuery(internal.ai.recall, { task: 'listing', placeId });
  const { facts } = await readPage(html, url, { today: localDate(now, CITY_TZ), notes, memory, meter: metered(ctx) });
  return comingUp(uniqueFacts(facts).filter((f) => f.startsAt > now && f.startsAt < now + 60 * DAY && !f.cancelled));
}

const FACT_OF: Record<string, DraftFact> = { ageMin: 'age', ageMax: 'age', bookingUrl: 'booking' };
/** One fact of the draft, corrected or confirmed in its editor, a picture picked, the events left out. Still nothing is public. */
export const fix = mutation({
  args: {
    placeId: v.string(),
    ...{ hours: v.optional(v.union(hoursV, v.null())), categories: v.optional(v.array(v.string())), description: v.optional(v.string()) },
    ...{ setting: v.optional(settingV), priceLevel: v.optional(v.number()), tags: v.optional(v.array(v.string())), awareness: v.optional(v.array(v.string())) },
    ...{ ageMin: v.optional(v.union(v.number(), v.null())), ageMax: v.optional(v.union(v.number(), v.null())), bookingUrl: v.optional(v.union(v.string(), v.null())), phone: v.optional(v.union(v.string(), v.null())) },
    ...{ picture: v.optional(v.union(v.string(), v.null())), noEvents: v.optional(v.boolean()), confirm: v.optional(v.array(v.string())) },
  },
  handler: async (ctx, { placeId, hours, categories, description, setting, priceLevel, tags, awareness, ageMin, ageMax, bookingUrl, phone, picture, noEvents, confirm = [] }) => {
    const { place } = await gatePlace(ctx, placeId);
    const d = await draftOf(ctx, place._id);
    if (!d) throw new ConvexError('not found');
    if (hours && !validHours(hours)) throw new ConvexError('bad hours');
    if (picture && !d.pictures?.includes(picture)) throw new ConvexError('bad image');
    const now = {
      ...(hours !== undefined && { hours: hours ?? undefined }),
      ...(categories && { categories: labels(categories, 10, 'bad categories') }),
      ...(description !== undefined && { description: checkDescription(description) }),
      ...(setting && { setting }),
      ...(priceLevel !== undefined && { priceLevel: checkPriceLevel(priceLevel) }),
      ...(tags && { tags: labels(tags, 20, 'bad tags') }),
      ...(awareness && { awareness: signals(awareness) }),
      ...placeAges(d, { ageMin, ageMax }),
      ...(bookingUrl !== undefined && { bookingUrl: checkUrl(bookingUrl ?? undefined) }),
      ...(phone !== undefined && { phone: checkPhone(phone ?? undefined) }),
    };
    const changed = [...new Set(Object.keys(now).map((k) => FACT_OF[k] ?? (k as DraftFact)))];
    const opened = [...changed, ...confirm.filter((f) => (DRAFT_FACTS as readonly string[]).includes(f)), ...(picture !== undefined ? ['picture'] : [])];
    await ctx.db.patch(d._id, {
      ...now,
      ...(picture !== undefined && { picture: picture ?? undefined }),
      ...(noEvents !== undefined && { noEvents: noEvents || undefined }),
      opened: [...new Set([...d.opened, ...opened])],
      settled: [...new Set([...d.settled, ...changed])],
      // The machine's first word stays, whatever is typed after it.
      was: { ...Object.fromEntries(changed.filter((f) => f !== 'description').map((f) => [f, factText(f, d as Parameters<typeof factText>[1])])), ...d.was },
    });
    return {};
  },
});

/**
 * "Alles übernehmen": the draft becomes the Place's, through the venue's own save (its review rules hold). What nobody
 * opened goes live too and stays marked as read by us, for the Place's people only. The one exception: hours nobody
 * looked at wait on the Place (`hoursDraft`) for their "Stimmt so", and guests see none until then.
 */
export const take = mutation({
  args: { placeId: v.string() },
  handler: async (ctx, { placeId }): Promise<{ hoursWait: boolean; waiting: boolean }> => {
    const access = await gatePlace(ctx, placeId);
    const { place, user } = access;
    const d = await draftOf(ctx, place._id);
    if (!d || d.reading) throw new ConvexError('not found');
    const looked = new Set(d.opened);
    const kept: string[] = settledByPeople(place); // set by hand meanwhile: theirs wins
    const free = (f: string) => !kept.includes(f);
    // A booking link is ours to set for a Place we still review (manage.ts `patchPlace`).
    const more = MORE_FACTS.filter((f) => has(d, f) && free(f) && !(f === 'booking' && needsReview(access)));
    const { setting, priceLevel, tags, ageMin, ageMax, bookingUrl, phone, awareness } = d;
    const values = { setting: { setting }, priceLevel: { priceLevel }, tags: { tags }, age: { ageMin, ageMax }, booking: { bookingUrl }, phone: { phone }, awareness: { awareness } };
    const taken: Parameters<typeof patchPlace>[3] = Object.assign({}, ...more.map((f) => values[f]));
    const image = d.picture && free('picture') ? { image: { imageUrl: d.picture, imageCrop: null } } : {};
    const { waiting } = await patchPlace(
      ctx,
      access,
      place,
      {
        ...(d.categories?.length && free('categories') && { categories: d.categories }),
        ...(d.description && free('description') && { description: d.description }),
        ...(d.hours && looked.has('hours') && free('hours') && { hours: d.hours }),
        ...taken,
        ...image,
      },
      'draft',
    );
    const hoursWait = !!d.hours && !looked.has('hours') && free('hours');
    const after = (await ctx.db.get(place._id))!;
    // Awareness signals wait for our look instead (`claim`).
    const unseen = [...(['categories', 'description', 'picture'] as const).filter((f) => has(d, f) && free(f)), ...more.filter((f) => f !== 'awareness')].filter((f) => !looked.has(f));
    const site = d.source.handle ? undefined : d.source.url;
    await ctx.db.patch(place._id, {
      origins: marked(after.origins, unseen, 'ai'),
      ...(hoursWait && { hoursDraft: d.hours }),
      // A link guests are sent to: ours to set for a Place we still review, as in `facts.patchPlace`. Read already, so the finder need not.
      ...(site && !place.website && !needsReview(access) && { website: site, websiteAt: Date.now() }),
    });
    const now = (f: string) => factText(f, d as Parameters<typeof factText>[1]);
    const fields = ['categories', 'hours', ...MORE_FACTS].filter((f) => looked.has(f)).map((f) => ({ field: f, was: d.was[f] ?? now(f), now: now(f) }));
    if (fields.length > 0) await note(ctx, { task: 'site', by: user._id, title: place.name, target: `draft:${place._id}`, placeId: place._id, fields });
    if (d.eventsUrl && !d.noEvents) await addSource(ctx, after, d.eventsUrl);
    await ctx.db.delete(d._id);
    await audit(ctx, access, 'place.draft.take', { organizerId: place.organizerId, target: place._id });
    return { hoursWait, waiting };
  },
});

/** The hours waiting on a Place for its people's yes; null once somebody set them by hand. */
export const waitingHours = (p: Doc<'places'>): Hours | null => (p.hoursDraft && !['venue', 'admin'].includes(p.origins?.hours ?? '') ? p.hoursDraft : null);

/** Those hours were confirmed or changed (convex/facts.ts): the answer is noted, and they no longer wait. */
export async function answerHours(ctx: MutationCtx, before: Doc<'places'>, by: Id<'users'>) {
  const was = waitingHours(before);
  if (!was) return;
  const after = await ctx.db.get(before._id);
  await ctx.db.patch(before._id, { hoursDraft: undefined });
  await note(ctx, { task: 'site', by, title: before.name, target: `draft:${before._id}`, placeId: before._id, fields: [{ field: 'hours', was: hoursText(was), now: hoursText(after?.hours) }] });
}
