// Winning Places before launch (docs/tech/OUTREACH.md): each Place's own page mitda.de/claim/<code>, where its people
// see their listing, answer the picture release (docs/tech/LEGAL.md "Bildfreigabe") and go on to ask for their
// account (convex/requests.ts `start`), and the admin's list of who was asked and what they said.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { allPlaces } from './admin';
import { audit, claimable, isClaimable, requireAdmin } from './lib/access';
import { cached } from './lib/cache';
import { requireCity } from './lib/city';
import { imageFor } from './lib/images';
import { isEmail, normalEmail } from './lib/loginCode';
import { text } from './lib/manage';
import { CHANNELS, isDue, logged, newCode, parseCode, RELEASE_VERSION, stageOf, todayPicks } from './lib/outreach';
import { placeGaps } from './lib/placeGaps';
import { caller, hit, tryHit } from './lib/rateLimit';
import { cap } from './lib/reply';
import { guestGaps } from './lib/requests';
import { DAY, HOUR, MIN } from './lib/time';
import { startMail } from './threads';

const channel = v.union(...CHANNELS.map((c) => v.literal(c)));

const rowOf = (ctx: QueryCtx, placeId: Id<'places'>) =>
  ctx.db
    .query('outreach')
    .withIndex('by_place', (q) => q.eq('placeId', placeId))
    .first();

async function byCode(ctx: QueryCtx, raw: string) {
  const code = parseCode(raw.slice(0, 40));
  const row = code
    ? await ctx.db
        .query('outreach')
        .withIndex('by_code', (q) => q.eq('code', code))
        .unique()
    : null;
  const place = row && (await ctx.db.get(row.placeId));
  return row && place?.status === 'published' ? { row, place } : null;
}

/** The Place's coming published events, soonest first. */
const coming = (ctx: QueryCtx, placeId: Id<'places'>, from: number, until: number, limit: number) =>
  ctx.db
    .query('events')
    .withIndex('by_place_start', (q) => q.eq('placeId', placeId).gte('startsAt', from).lt('startsAt', until))
    .filter((q) => q.eq(q.field('status'), 'published'))
    .take(limit);

/** Sets the answer on the row and what follows from it on the Place: a no takes its pictures out at once. */
async function settle(ctx: MutationCtx, row: Doc<'outreach'>, fields: Partial<Doc<'outreach'>>, entry: { what: string; by?: Id<'users'>; note?: string }) {
  const at = Date.now();
  await ctx.db.patch(row._id, { ...fields, answeredAt: at, log: logged(row.log, { at, ...entry }) });
  await ctx.db.patch(row.placeId, { picturesOff: fields.answer === 'no' ? true : undefined });
}

// The Place's page. Public: whoever holds the code speaks for the Place, so the code is long (lib/outreach.ts).

/**
 * What mitda.de/claim/<code> shows: the listing as guests see it, the next events, what guests still miss and where
 * the release stands. Pictures only after a yes (owner, 2026-12-21). null = no such page.
 */
export const page = query({
  args: { code: v.string(), now: v.number() },
  handler: async (ctx, args) => {
    const found = await byCode(ctx, args.code);
    if (!found) return null;
    const { row, place } = found;
    const city = await ctx.db.get(place.cityId);
    const taken = !(await claimable(ctx, place));
    const yes = row.answer === 'yes';
    const events = await coming(ctx, place._id, args.now, args.now + 60 * DAY, 2);
    return {
      placeId: place._id,
      citySlug: city?.slug ?? '',
      name: place.name,
      address: place.address,
      category: place.categories[0] ?? null,
      image: yes ? (await imageFor(ctx, place)).image : null,
      events: await Promise.all(events.map(async (e) => ({ _id: e._id, title: e.title, startsAt: e.startsAt, image: yes ? (await imageFor(ctx, e, place)).image : null }))),
      gaps: guestGaps(placeGaps(place)),
      taken, // it has its own account: the partner terms cover its pictures, nothing to answer here
      answer: taken ? null : (row.answer ?? null),
      signer: row.signer ?? null,
      answeredAt: row.answeredAt ?? null,
      version: RELEASE_VERSION,
    };
  },
});

/** The page was opened: stamped once, so the admin sees that the card arrived. Says nothing about who opened it. */
export const opened = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const who = await caller(ctx);
    if (who.user || !(await tryHit(ctx, `claim-open:${who.key}`, 30, 10 * MIN))) return; // not our own looks, not a script
    const found = await byCode(ctx, args.code);
    if (!found || found.row.openedAt) return;
    const at = Date.now();
    await ctx.db.patch(found.row._id, { openedAt: at, log: logged(found.row.log, { at, what: 'opened' }) });
  },
});

/**
 * The answer to the picture release. A yes needs the name of who gives it and the text version it was shown
 * ('stale text' when the wording changed meanwhile: the page reloads it). A no, or taking a yes back, switches the
 * Place's pictures off at once. Either answer may be changed later through the same page.
 */
export const answer = mutation({
  args: { code: v.string(), yes: v.boolean(), version: v.number(), name: v.optional(v.string()), photographer: v.optional(v.string()), reason: v.optional(v.string()) },
  handler: async (ctx, args): Promise<'yes' | 'no'> => {
    const who = await caller(ctx);
    await hit(ctx, `claim:${who.key}`, 10, HOUR);
    const found = await byCode(ctx, args.code);
    if (!found) throw new ConvexError('no page');
    if (!(await claimable(ctx, found.place))) throw new ConvexError('already claimed');
    if (!args.yes) {
      const reason = text(args.reason ?? '', 0, 300, 'bad reason');
      await settle(ctx, found.row, { answer: 'no', via: 'link' }, { what: found.row.answer === 'yes' ? 'withdrawn' : 'no', ...(reason && { note: reason }) });
      return 'no';
    }
    if (args.version !== RELEASE_VERSION) throw new ConvexError('stale text');
    const signer = text(args.name ?? '', 2, 80, 'bad name');
    const photographer = text(args.photographer ?? '', 0, 80, 'bad photographer');
    await settle(ctx, found.row, { answer: 'yes', via: 'link', signer, photographer: photographer || undefined, version: RELEASE_VERSION }, { what: 'yes', note: signer });
    return 'yes';
  },
});

// The admin's side.

async function adminRow(ctx: MutationCtx, placeId: string) {
  const user = await requireAdmin(ctx);
  const id = ctx.db.normalizeId('places', placeId);
  const place = id ? await ctx.db.get(id) : null;
  if (!place) throw new ConvexError('no place');
  const row = await rowOf(ctx, place._id);
  return { user, place, row };
}

/** The Place's row, made the first time an admin opens it. Returns its code. */
export const ensure = mutation({
  args: { placeId: v.string() },
  handler: async (ctx, args) => {
    const { place, row } = await adminRow(ctx, args.placeId);
    if (row) return row.code;
    for (let i = 0; i < 10; i++) {
      const code = newCode(Math.random);
      if (await ctx.db.query('outreach').withIndex('by_code', (q) => q.eq('code', code)).unique()) continue;
      await ctx.db.insert('outreach', { placeId: place._id, cityId: place.cityId, code });
      return code;
    }
    throw new ConvexError('no code');
  },
});

/**
 * The city's published Places and where each stands: `today` is the handful to do next, `counts` every stage.
 * shortcut: reads up to 1000 places and the city's next 3000 events of 30 days (later ones are not counted); fine for
 * one city, a stored counter past that.
 */
export const list = query({
  args: { citySlug: v.string(), now: v.number() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const city = await requireCity(ctx, args.citySlug);
    const places = (await allPlaces(ctx, [city])).filter((p) => p.status === 'published');
    const rows = new Map((await ctx.db.query('outreach').withIndex('by_city', (q) => q.eq('cityId', city._id)).collect()).map((r) => [r.placeId, r]));
    const next = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', args.now).lt('startsAt', args.now + 30 * DAY))
      .take(3000);
    const byPlace = Map.groupBy(next, (e) => e.placeId);
    const get = cached(ctx); // most Places share the editorial's organizer
    const out = await Promise.all(
      places.map(async (place) => {
        const row = rows.get(place._id);
        const hasAccount = !isClaimable(place.organizerId, await get(place.organizerId));
        const events = byPlace.get(place._id) ?? [];
        return {
          placeId: place._id,
          name: place.name,
          address: place.address,
          category: place.categories[0] ?? null,
          image: (await imageFor(ctx, place)).image,
          events: events.length,
          nextEvent: events[0] ? { title: events[0].title, startsAt: events[0].startsAt } : null,
          stage: stageOf(row, hasAccount),
          due: isDue(row, hasAccount, args.now),
          anchor: row?.anchor === true,
          channel: row?.channel ?? null,
          askedAt: row?.askedAt ?? null,
          openedAt: row?.openedAt ?? null,
          answeredAt: row?.answeredAt ?? null,
          signer: row?.signer ?? null,
          answer: row?.answer ?? null,
          hasAccount,
        };
      }),
    );
    const counts = { open: 0, asked: 0, yes: 0, account: 0, no: 0 };
    for (const r of out) counts[r.stage]++;
    return { places: out, today: todayPicks(out, args.now).map((r) => r.placeId), counts };
  },
});

/** How many Places are due for a second try (`due` in `list`): the sidebar's number, without reading every Place. */
export const dueCount = query({
  args: { citySlug: v.string(), now: v.number() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const city = await requireCity(ctx, args.citySlug);
    const rows = await ctx.db.query('outreach').withIndex('by_city', (q) => q.eq('cityId', city._id)).collect();
    const due = await Promise.all(
      rows.filter((r) => isDue(r, false, args.now)).map(async (r) => {
        const place = await ctx.db.get(r.placeId);
        return place?.status === 'published' && (await claimable(ctx, place));
      }),
    );
    return due.filter(Boolean).length;
  },
});

/**
 * One Place for the pane: its page's code (null until `ensure` ran), the release as given, our notes and the log.
 * `mail`: the conversation with the address we write to (`email`), where its answers come in; null until one exists.
 */
export const detail = query({
  args: { placeId: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('places', args.placeId);
    const place = id ? await ctx.db.get(id) : null;
    if (!place) return null;
    const row = await rowOf(ctx, place._id);
    const address = row?.email;
    const thread = address ? await ctx.db.query('threads').withIndex('by_email', (q) => q.eq('email', address)).first() : null;
    const last = thread && (await ctx.db.query('messages').withIndex('by_thread', (q) => q.eq('threadId', thread._id)).order('desc').first());
    return {
      code: row?.code ?? null,
      email: address ?? null,
      mail: thread && last ? { threadId: thread._id, at: thread.lastAt, fromThem: thread.lastFrom === 'venue', unread: thread.adminUnread, text: last.subject ?? cap(last.body.split('\n')[0], 140) } : null,
      website: place.website ?? null,
      picturesOff: place.picturesOff === true,
      photographer: row?.photographer ?? null,
      version: row?.version ?? null,
      via: row?.via ?? null,
      person: row?.contact?.person ?? null,
      note: row?.contact?.note ?? null,
      log: [...(row?.log ?? [])].reverse().map((e) => ({ at: e.at, what: e.what, note: e.note ?? null, byAdmin: !!e.by })),
    };
  },
});

/** We approached the Place this way, now. */
export const asked = mutation({
  args: { placeId: v.string(), channel },
  handler: async (ctx, args) => {
    const { user, row } = await adminRow(ctx, args.placeId);
    if (!row) throw new ConvexError('no row');
    const at = Date.now();
    await ctx.db.patch(row._id, { askedAt: at, channel: args.channel, log: logged(row.log, { at, what: `asked.${args.channel}`, by: user._id }) });
    await audit(ctx, { user }, 'admin.outreach.asked', { target: row.placeId, detail: args.channel });
  },
});

/**
 * A mail to the Place, written in the sheet: it goes out as "Neue Mail" does (threads.ts `startMail`: the address gets
 * its conversation, the answers come back there), the Place keeps the address and counts as asked.
 */
export const mail = mutation({
  args: { placeId: v.string(), email: v.string(), subject: v.string(), body: v.string(), plain: v.optional(v.boolean()) },
  handler: async (ctx, args): Promise<Id<'threads'>> => {
    const { user, row } = await adminRow(ctx, args.placeId);
    if (!row) throw new ConvexError('no row');
    const { threadId, email } = await startMail(ctx, user, args);
    const at = Date.now();
    await ctx.db.patch(row._id, { askedAt: at, channel: 'mail', email, log: logged(row.log, { at, what: 'asked.mail', by: user._id, note: email }) });
    await audit(ctx, { user }, 'admin.outreach.asked', { target: row.placeId, detail: 'mail' });
    return threadId;
  },
});

/**
 * An answer that reached us outside the page (a letter, a talk): typed in with a note saying where the proof lies.
 * A yes needs who gave it; it counts for the current text only if that text was what they answered.
 */
export const record = mutation({
  args: { placeId: v.string(), yes: v.boolean(), signer: v.optional(v.string()), note: v.string() },
  handler: async (ctx, args) => {
    const { user, row } = await adminRow(ctx, args.placeId);
    if (!row) throw new ConvexError('no row');
    const note = text(args.note, 3, 300, 'bad note');
    if (args.yes) {
      const signer = text(args.signer ?? '', 2, 80, 'bad name');
      await settle(ctx, row, { answer: 'yes', via: 'admin', signer, version: RELEASE_VERSION }, { what: 'yes', by: user._id, note: `${signer}: ${note}` });
    } else {
      await settle(ctx, row, { answer: 'no', via: 'admin' }, { what: 'no', by: user._id, note });
    }
    await audit(ctx, { user }, `admin.outreach.${args.yes ? 'yes' : 'no'}`, { target: row.placeId, detail: note });
  },
});

/** Our own notes on the Place: whom to ask for, the address its mails come from (''= none), anything to remember, and whether it is an anchor. */
export const keep = mutation({
  args: { placeId: v.string(), person: v.optional(v.string()), note: v.optional(v.string()), anchor: v.optional(v.boolean()), email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { user, row } = await adminRow(ctx, args.placeId);
    if (!row) throw new ConvexError('no row');
    const person = args.person === undefined ? row.contact?.person : text(args.person, 0, 80, 'bad name') || undefined;
    const note = args.note === undefined ? row.contact?.note : text(args.note, 0, 500, 'bad note') || undefined;
    const email = args.email === undefined ? row.email : args.email.trim() ? normalEmail(args.email) : undefined;
    if (email && !isEmail(email)) throw new ConvexError('bad email');
    await ctx.db.patch(row._id, {
      email,
      contact: person || note ? { ...(person && { person }), ...(note && { note }) } : undefined,
      ...(args.anchor !== undefined && { anchor: args.anchor ? true : undefined }),
    });
    await audit(ctx, { user }, 'admin.outreach.keep', { target: row.placeId });
  },
});
