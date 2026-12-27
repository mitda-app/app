// The admin inbox (docs/tech/ADMIN.md "Inbox"): one stream of everything that needs a decision, who has which card open,
// and the `look` lane's decisions. Urgency and keys: lib/inbox.ts. The other decisions live where they did:
// admin.reviewItem / approveRequest / rejectRequest / approveAllFrom, awareness.review, reports.resolve, threads, inbound.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query } from './_generated/server';
import { dealOut, eventOut, hideItem, pendingChanges, pendingQueue, placeChangeOut, placeLookOut, placesByCity, requestOut, seriesOut } from './admin';
import { awarenessQueue } from './awareness';
import { giveawayOut, waitingGiveaways } from './giveaways';
import { judgedOf } from './judge';
import { openDisputes } from './redemptions';
import { openReports, reportOut } from './reports';
import { audit, demote, requireAdmin } from './lib/access';
import { cached } from './lib/cache';
import { CLAIM_MS, claimKey, clearClaim, isClaimKey, LANES, urgency, type Lane } from './lib/inbox';
import { checkReason } from './lib/manage';
import { flagged, lookOfGathering, lookOut, settle } from './moderation';
import { worthOf } from './worth';
import { addDays, occurrences, startMs } from './lib/series';
import { post, threadFor } from './lib/thread';
import { pageOf } from './placePage';
import { CITY_TZ, localDate } from './lib/time';
import { trustOf } from './lib/trust';

const N = 100; // per source; the inbox is a working list, not an archive
const PREVIEW = 140;

const lane = v.union(...LANES.map((l) => v.literal(l)));
// 'place': a trusted venue's new description went live (manage.updatePlace).
const lookKind = v.union(v.literal('event'), v.literal('deal'), v.literal('series'), v.literal('place'));
type LookKind = 'event' | 'deal' | 'series' | 'place';

/**
 * Every entry of every lane, most urgent first, with who has it open. `lane` narrows the entries; `counts` are always all.
 * `claims: false` leaves the claims out (every `claim` is null): the screen reads them from `claims` below, so opening
 * a card (which claims it) does not rerun and resend this whole list. Older builds send nothing and get them as before.
 */
export const list = query({
  // `pages`: also the link pages to look at (kind 'page', since 1.50). Older builds have no card for them and send nothing.
  // `gatherings`: also people's invitations that ask to be shown in the app (kind 'gathering', since 1.51); as `pages`.
  // `giveaways`: also a new venue's giveaway that waits for our yes (kind 'giveaway', since 1.109); as `pages`.
  // `disputes`: also the groups a venue says were not there (kind 'dispute', since 1.128); as `pages`.
  // `dates`: the dates of one found event (convex/lib/dates.ts) as one entry, its first date, every date on its card
  // (since 1.79). Older builds get one entry per date, each with only its own date.
  // `flags`: also what the model flagged on a Place's live texts and pictures (kind 'moderation', since 1.94); as `pages`.
  args: { now: v.number(), lane: v.optional(lane), claims: v.optional(v.boolean()), pages: v.optional(v.boolean()), gatherings: v.optional(v.boolean()), dates: v.optional(v.boolean()), flags: v.optional(v.boolean()), giveaways: v.optional(v.boolean()), disputes: v.optional(v.boolean()) },
  handler: async (ctx, { now, lane: only, claims: withClaims, pages: withPages, gatherings: withGatherings, dates: withDates, flags: withFlags, giveaways: withGiveaways, disputes: withDisputes }) => {
    const me = await requireAdmin(ctx);
    const get = cached(ctx);
    const placesOf = placesByCity(ctx);
    const [[requests, events, deals, activeSeries], changes, awareness, reports, threads, mails, unseen, claims, pages, gatherings, flags, giveaways, disputes] = await Promise.all([
      pendingQueue(ctx, N),
      pendingChanges(ctx, N),
      awarenessQueue(ctx),
      openReports(ctx),
      ctx.db
        .query('threads')
        .withIndex('by_admin_unread', (q) => q.gt('adminUnread', 0))
        .take(N),
      ctx.db
        .query('inboundMail')
        .withIndex('by_status', (q) => q.eq('status', 'unmatched'))
        .take(N),
      Promise.all([
        ctx.db
          .query('events')
          .withIndex('by_unseen', (q) => q.eq('unseen', true))
          .take(N),
        ctx.db
          .query('deals')
          .withIndex('by_unseen', (q) => q.eq('unseen', true))
          .take(N),
        ctx.db
          .query('eventSeries')
          .withIndex('by_unseen', (q) => q.eq('unseen', true))
          .take(N),
        ctx.db
          .query('places')
          .withIndex('by_unseen', (q) => q.eq('unseen', true))
          .take(N),
      ]),
      // shortcut: a claim lives 10 minutes and there are a handful of admins, so the whole table is small; index by user past 500
      withClaims === false ? [] : ctx.db.query('adminClaims').take(500),
      withPages
        ? ctx.db
            .query('places')
            .withIndex('by_page_unseen', (q) => q.eq('pageUnseen', true))
            .take(N)
        : [],
      withGatherings
        ? ctx.db
            .query('gatherings')
            .withIndex('by_publish', (q) => q.eq('publish', 'asked'))
            .take(N)
        : [],
      withFlags ? flagged(ctx, now) : [],
      withGiveaways ? waitingGiveaways(ctx, N) : [],
      withDisputes ? openDisputes(ctx, N) : [],
    ]);

    // A flagged text on the card where its thing waits anyway; one that is live is a card of its own, not also "look".
    const lookOn = async (id: string) => {
      const f = flags.find((x) => x.waits && x.row.targetId === id);
      return f ? { ...(await lookOut(get, f.row))!, parts: f.parts! } : null;
    };
    const alone = flags.filter((f) => !f.waits);
    const flaggedLive = new Set(alone.filter((f) => f.row.part === 'text').map((f) => f.row.targetId));

    const venue = async (id: Id<'organizers'> | null | undefined) => {
      const o = await get(id);
      return o && { id: o._id, name: o.name, trust: trustOf(o) };
    };
    const held = new Map(claims.filter((c) => c.until > now).map((c) => [c.key, c]));
    const claimOf = async (key: string) => {
      const c = held.get(key);
      return c ? { userId: c.userId, name: (await get(c.userId))?.name ?? null, until: c.until, mine: c.userId === me._id } : null;
    };
    // The next date of a series, for "starts within 48 hours".
    const nextDate = async (s: Doc<'eventSeries'>) => {
      const tz = (await get(s.cityId))?.timezone ?? CITY_TZ;
      const today = localDate(now, tz);
      const date = occurrences(s, today, addDays(today, 3)).find((d) => startMs(d, s.startTime, tz) >= now);
      return date ? startMs(date, s.startTime, tz) : null;
    };
    // A deal matters from when it is valid: already valid = now; over = no date.
    const dealDue = (d: Doc<'deals'>) => (d.validFromDate === undefined || (d.validToDate !== undefined && d.validToDate < now) ? null : Math.max(d.validFromDate, now));

    const entry = async <K extends string, C>(
      l: Lane,
      kind: K,
      id: string,
      e: { waitingSince: number; title: string; venue: Awaited<ReturnType<typeof venue>>; card: C; nudged?: boolean; due?: number | null },
    ) => {
      const key = claimKey(l, id, kind);
      return {
        key,
        lane: l,
        kind,
        id,
        urgency: urgency({ lane: l, waitingSince: e.waitingSince, nudged: e.nudged, due: e.due }, now),
        waitingSince: e.waitingSince,
        due: e.due ?? null,
        title: e.title,
        venue: e.venue,
        claim: await claimOf(key),
        card: e.card,
      };
    };

    const lanes = await Promise.all([
      // report
      Promise.all(
        reports.map(async (r) => {
          const card = await reportOut(ctx, r);
          return entry('report', 'report', r._id, { waitingSince: r._creationTime, title: card.title ?? 'Meldung', venue: await venue(card.organizerId), card });
        }),
      ),
      // report: a group the venue says was not there (redemptions.dispute)
      Promise.all(
        disputes.map(async ({ r, card }) => entry('report', 'dispute', r._id, { waitingSince: r.dispute!.at, title: card.dealTitle ?? card.perk, venue: await venue(r.organizerId), card })),
      ),
      // message: the venue wrote last; waiting since its first message we have not read
      Promise.all(
        threads.map(async (t) => {
          // shortcut: whole messages (mail with its raw text) for a preview, so at most 5 per thread; past 5 unread,
          // "waiting since" is the 5th newest. Keep the preview and the first unread time on the thread to drop this read.
          const recent = await ctx.db
            .query('messages')
            .withIndex('by_thread', (q) => q.eq('threadId', t._id))
            .order('desc')
            .take(Math.min(t.adminUnread, 5));
          const theirs = recent.filter((m) => m.from === 'venue');
          const request = await get(t.requestId);
          const v = await venue(t.organizerId);
          const last = theirs[0];
          return entry('message', 'thread', t._id, {
            waitingSince: theirs.at(-1)?._creationTime ?? t.lastAt,
            title: v?.name ?? request?.venueName ?? t.email ?? 'Nachricht',
            venue: v,
            card: {
              threadId: t._id,
              organizerId: t.organizerId ?? null,
              requestId: t.requestId ?? null,
              email: t.email ?? null, // someone who wrote to our contact address
              unread: t.adminUnread,
              lastAt: t.lastAt,
              preview: last ? last.body.slice(0, PREVIEW) : null,
              via: last?.via ?? null,
              about: last?.about ?? null,
            },
          });
        }),
      ),
      // request
      Promise.all(
        requests.map(async (r) =>
          entry('request', r.kind, r._id, { waitingSince: r._creationTime, nudged: !!r.nudgedAt, title: r.venueName, venue: null, card: { ...(await requestOut(ctx, get, r, placesOf)), worth: await worthOf(ctx, get, { kind: 'request', doc: r }) } }),
        ),
      ),
      // review: items of venues at level `new`, name/address changes, awareness claims
      Promise.all(
        [...groupDates(events, !!withDates).values()].map(async (group) => {
          const e = group[0];
          const card = { ...(await eventOut(ctx, get, e)), ...(await judgedOf(ctx, get, e)), dates: group.map((d) => ({ _id: d._id, startsAt: d.startsAt })), look: await lookOn(e._id), worth: await worthOf(ctx, get, { kind: 'event', doc: e }) };
          return entry('review', 'event', e._id, { waitingSince: e.verifiedAt ?? e._creationTime, due: e.startsAt, title: e.title, venue: await venue(e.organizerId), card });
        }),
      ),
      Promise.all(
        deals.map(async (d) => {
          const card = { ...(await dealOut(get, d)), look: await lookOn(d._id), worth: await worthOf(ctx, get, { kind: 'deal', doc: d }) };
          return entry('review', 'deal', d._id, { waitingSince: d._creationTime, due: dealDue(d), title: d.title, venue: await venue(card.organizerId), card });
        }),
      ),
      Promise.all(
        activeSeries
          .filter((s) => s.review === 'pending')
          .map(async (s) =>
            entry('review', 'series', s._id, { waitingSince: s._creationTime, due: await nextDate(s), title: s.title, venue: await venue(s.organizerId), card: { ...(await seriesOut(get, s)), look: await lookOn(s._id), worth: await worthOf(ctx, get, { kind: 'series', doc: s }) } }),
          ),
      ),
      Promise.all(
        changes.map(async (p) =>
          entry('review', 'placeChange', p._id, { waitingSince: p.verifiedAt, title: p.name, venue: await venue(p.organizerId), card: { ...(await placeChangeOut(ctx, get, p)), look: await lookOn(p._id) } }),
        ),
      ),
      Promise.all(
        awareness.map(async (a) => {
          const doc = await get(ctx.db.normalizeId('events', a._id) ?? ctx.db.normalizeId('places', a._id));
          return entry('review', 'awareness', a._id, {
            waitingSince: doc?.verifiedAt ?? doc?._creationTime ?? now,
            due: a.startsAt,
            title: a.title,
            venue: await venue(a.organizerId),
            card: a,
          });
        }),
      ),
      // look: live already (level `trusted`), not looked at yet
      Promise.all(
        unseen[0]
          .filter((e) => e.status === 'published' && !e.review && !flaggedLive.has(e._id))
          .map(async (e) =>
            entry('look', 'event', e._id, { waitingSince: e.verifiedAt ?? e._creationTime, due: e.startsAt, title: e.title, venue: await venue(e.organizerId), card: await eventOut(ctx, get, e) }),
          ),
      ),
      Promise.all(
        unseen[1]
          .filter((d) => d.status === 'active' && !d.review && !flaggedLive.has(d._id))
          .map(async (d) => {
            const card = await dealOut(get, d);
            return entry('look', 'deal', d._id, { waitingSince: d._creationTime, title: d.title, venue: await venue(card.organizerId), card });
          }),
      ),
      Promise.all(
        unseen[2]
          .filter((s) => s.status === 'active' && !s.review && !flaggedLive.has(s._id))
          .map(async (s) => entry('look', 'series', s._id, { waitingSince: s._creationTime, title: s.title, venue: await venue(s.organizerId), card: await seriesOut(get, s) })),
      ),
      Promise.all(
        unseen[3]
          .filter((p) => p.status === 'published' && !flaggedLive.has(p._id))
          .map(async (p) => entry('look', 'place', p._id, { waitingSince: p.verifiedAt, title: p.name, venue: await venue(p.organizerId), card: await placeLookOut(ctx, get, p) })),
      ),
      // look: a Place's link page with a new link, sentence or logo, live already (placePage.save). Before the Place is live too.
      Promise.all(
        pages.map(async (p) => {
          const fresh = new Set(p.pageNew ?? []);
          const page = await pageOf(ctx, p);
          return entry('look', 'page', p._id, {
            waitingSince: p.verifiedAt,
            title: p.name,
            venue: await venue(p.organizerId),
            card: {
              handle: p.handle ?? null,
              live: p.status === 'published',
              line: page.line && { text: page.line, fresh: fresh.has('line') },
              logo: page.logo && { url: page.logo, fresh: fresh.has('logo') },
              links: page.links.map((l) => ({ ...l, fresh: fresh.has(l.id) })),
            },
          });
        }),
      ),
      // review: a person's invitation that asks to be shown in the app (gatherings.reviewPublish). A home's address is
      // part of what we look at: it is why the host was warned.
      Promise.all(
        gatherings
          .filter((g) => g.status === 'open')
          .map(async (g) => {
            const place = g.where.kind === 'place' ? await get(g.where.placeId) : null;
            return entry('review', 'gathering', g._id, {
              waitingSince: g.publishAskedAt ?? g._creationTime,
              title: g.title,
              venue: null,
              due: g.startsAt,
              card: {
                token: g.shareToken,
                category: g.category,
                note: g.note ?? null,
                look: await lookOfGathering(ctx, get, g),
                worth: await worthOf(ctx, get, { kind: 'gathering', doc: g }),
                startsAt: g.startsAt,
                hostName: g.hostName ?? null,
                account: !!g.hostId,
                // What came with the request; none: asked by a build before the request had a form.
                request: g.publishRequest ?? null,
                endsAt: g.endsAt ?? null,
                where: g.where.kind,
                place: g.where.kind === 'place' ? (place?.name ?? null) : g.where.kind === 'spot' ? g.where.label : (g.where.address ?? null),
              },
            });
          }),
      ),
      // review: a new venue's giveaway. Due by its draw: after that a yes moves it back.
      Promise.all(
        giveaways.map(async ({ g, event }) =>
          entry('review', 'giveaway', g._id, { waitingSince: g._creationTime, due: g.drawAt, title: event.title, venue: await venue(g.organizerId), card: { ...(await giveawayOut(ctx, g, event)), eventId: event._id, startsAt: event.startsAt } }),
        ),
      ),
      // review: a Place's text or picture the model flagged (convex/moderation.ts). It is live: soon, like a valid deal.
      Promise.all(
        alone.map(async ({ row, live, organizerId, title, placeName, startsAt, parts, image }) =>
          entry('review', 'moderation', row._id, {
            waitingSince: row.look!.at,
            due: live ? now : null,
            title,
            venue: await venue(organizerId),
            card: { of: row.kind as Exclude<typeof row.kind, 'gathering'>, targetId: row.targetId, part: row.part, live, placeName, startsAt, parts, image, look: (await lookOut(get, row))! },
          }),
        ),
      ),
      // mail we could not put into a conversation
      Promise.all(
        mails.map((m) =>
          entry('mail', 'mail', m._id, {
            waitingSince: m._creationTime,
            title: m.subject ?? m.from,
            venue: null,
            card: { emailId: m.emailId, from: m.from, to: m.to, subject: m.subject ?? null, text: m.text ?? null, reason: m.reason ?? null },
          }),
        ),
      ),
    ]);

    const all = lanes.flat().sort((a, b) => b.urgency - a.urgency);
    const counts = Object.fromEntries(LANES.map((l) => [l, all.filter((e) => e.lane === l).length])) as Record<Lane, number>;
    return {
      entries: only ? all.filter((e) => e.lane === only) : all,
      counts,
      clear: LANES.every((l) => l === 'look' || counts[l] === 0), // "alles erledigt": `look` never blocks it
    };
  },
});

/** Who has which entry open (expired ones too: the screen compares `until` with its clock). Small, and the only query a claim reruns. */
export const claims = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireAdmin(ctx);
    const get = cached(ctx);
    const rows = await ctx.db.query('adminClaims').take(500); // as in `list`: a handful of admins, 10 minutes each
    return Promise.all(rows.map(async (c) => ({ key: c.key, name: (await get(c.userId))?.name ?? null, until: c.until, mine: c.userId === me._id })));
  },
});

/**
 * Opening a card claims it for 10 minutes; the open card calls this again to renew. Another admin's live claim is taken
 * over only with `takeOver` (the UI asks first); otherwise `ok: false` says who has it. Expired claims are simply replaced.
 */
export const claim = mutation({
  args: { key: v.string(), takeOver: v.optional(v.boolean()) },
  handler: async (ctx, { key, takeOver }) => {
    const me = await requireAdmin(ctx);
    if (!isClaimKey(key)) throw new ConvexError('bad key');
    const now = Date.now();
    const rows = await ctx.db
      .query('adminClaims')
      .withIndex('by_key', (q) => q.eq('key', key))
      .take(10);
    const other = rows.find((r) => r.until > now && r.userId !== me._id);
    if (other && !takeOver) return { ok: false as const, userId: other.userId, name: (await ctx.db.get(other.userId))?.name ?? null, until: other.until };
    const mine = rows.find((r) => r.userId === me._id);
    await Promise.all(rows.filter((r) => r !== mine).map((r) => ctx.db.delete(r._id)));
    const until = now + CLAIM_MS;
    if (mine) await ctx.db.patch(mine._id, { until });
    else await ctx.db.insert('adminClaims', { key, userId: me._id, until });
    return { ok: true as const, userId: me._id, name: me.name ?? null, until };
  },
});

/** The card was closed without a decision: let go of it (only one's own claim; expired ones go too). */
export const release = mutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const me = await requireAdmin(ctx);
    const now = Date.now();
    const rows = await ctx.db
      .query('adminClaims')
      .withIndex('by_key', (q) => q.eq('key', key))
      .take(10);
    await Promise.all(rows.filter((r) => r.userId === me._id || r.until <= now).map((r) => ctx.db.delete(r._id)));
  },
});

async function pullDescription(ctx: Parameters<typeof clearClaim>[0], user: Doc<'users'>, id: string, reason: string) {
  const place = (await lookItem(ctx, 'place', id)) as Doc<'places'>;
  await ctx.db.patch(place._id, { description: undefined, descriptionAlt: undefined, unseen: undefined });
  await settle(ctx, id, false, user._id);
  await clearClaim(ctx, claimKey('look', id));
  await audit(ctx, { user }, 'admin.place.pullDescription', { organizerId: place.organizerId, target: id, detail: reason });
  return { organizerId: place.organizerId, title: place.name };
}

async function lookItem(ctx: Parameters<typeof clearClaim>[0], kind: LookKind, id: string) {
  const table = kind === 'event' ? 'events' : kind === 'deal' ? 'deals' : kind === 'series' ? 'eventSeries' : 'places';
  const docId = ctx.db.normalizeId(table, id);
  const doc = docId ? await ctx.db.get(docId) : null;
  if (!doc) throw new ConvexError('not found');
  return doc;
}

/** "Gesehen": a live item of a trusted venue leaves the `look` lane. */
export const seen = mutation({
  args: { kind: lookKind, id: v.string() },
  handler: async (ctx, { kind, id }) => {
    const user = await requireAdmin(ctx);
    const doc = await lookItem(ctx, kind, id);
    await ctx.db.patch(doc._id, { unseen: undefined });
    await clearClaim(ctx, claimKey('look', id));
    const organizerId = 'organizerId' in doc ? doc.organizerId : (await ctx.db.get((doc as Doc<'deals'>).placeId))?.organizerId;
    await audit(ctx, { user }, `admin.${kind}.seen`, { organizerId, target: id });
  },
});

/**
 * "Rausnehmen": the item is taken out of the feed (as admin.hide), leaves the `look` lane, the venue drops a trust level and
 * gets `reason` as a message about the item (that message is its notice). A place stays: what was looked at is its new
 * description, so only that goes.
 */
export const pull = mutation({
  args: { kind: lookKind, id: v.string(), reason: v.string() },
  handler: async (ctx, { kind, id, reason }) => {
    const user = await requireAdmin(ctx);
    const body = checkReason(reason);
    if (!body) throw new ConvexError('bad reason');
    const { organizerId, title } = kind === 'place' ? await pullDescription(ctx, user, id, body) : await hideItem(ctx, user, kind, id, body);
    if (organizerId) await post(ctx, await threadFor(ctx, { organizerId }), { from: 'admin', userId: user._id, body, about: { kind, id, title } });
    await demote(ctx, user, organizerId, `${kind}.pull ${id}`);
  },
});

/** Waiting events by linked dates, each group by start (its first date leads); `on` false: each event its own. */
function groupDates(events: Doc<'events'>[], on: boolean) {
  const groups = new Map<string, Doc<'events'>[]>();
  for (const e of [...events].sort((a, b) => a.startsAt - b.startsAt)) {
    const key = (on && e.dates) || e._id;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return groups;
}
