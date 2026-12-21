// Brand-funded deals (docs/tech/CAMPAIGNS.md): admins set up a campaign, a venue joins it in Mein Place (that makes an
// ordinary deal at its place), the brand reads its numbers by a private link. Rules: convex/lib/campaign.ts.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { announce } from './follows';
import { audit, gateManager as gate, requireAdmin } from './lib/access';
import { campaignDeal, checkCampaign, lookOf, placesMax } from './lib/campaign';
import { dealPhase } from './lib/deals';
import { counted } from './lib/redeem';
import { CITY_TZ } from './lib/time';
import { isToken, newToken } from './lib/token';

// Far above what a campaign's rounds reach (`rounds` is at most 10 000, a venue's share far less).
const SCAN = 2000;
const MAX_CAMPAIGNS = 200;

const fields = {
  brand: v.string(),
  line: v.optional(v.string()),
  color: v.string(),
  onColor: v.string(),
  accent: v.string(),
  logoId: v.optional(v.union(v.id('_storage'), v.null())), // null clears it; unset keeps it
  title: v.string(),
  minGroupSize: v.number(),
  perk: v.string(),
  perkAlcoholFree: v.optional(v.string()),
  ageMin: v.optional(v.number()),
  validWeekdays: v.array(v.number()),
  validFromTime: v.optional(v.string()),
  validToTime: v.optional(v.string()),
  validFromDate: v.number(),
  validToDate: v.number(),
  rounds: v.number(),
  perPlace: v.number(),
  delivery: v.union(v.literal('brand'), v.literal('us')),
};

const dealsOf = (ctx: QueryCtx, campaignId: Id<'campaigns'>) =>
  ctx.db
    .query('deals')
    .withIndex('by_campaign', (q) => q.eq('campaignId', campaignId))
    .take(MAX_CAMPAIGNS);

/** A deal's rounds that count: activated in front of staff, by a real guest. */
async function given(ctx: QueryCtx, dealId: Id<'deals'>) {
  const rows = await ctx.db
    .query('redemptions')
    .withIndex('by_deal_day', (q) => q.eq('dealId', dealId))
    .take(SCAN);
  return rows.filter(counted);
}

/** What guests, venues and the brand see of a campaign: its look and its terms, nothing of ours. */
const terms = (c: Doc<'campaigns'>) => ({
  _id: c._id,
  look: lookOf(c),
  title: c.title,
  minGroupSize: c.minGroupSize,
  perk: c.perk,
  perkAlcoholFree: c.perkAlcoholFree ?? null,
  ageMin: c.ageMin ?? null,
  validWeekdays: c.validWeekdays,
  validFromTime: c.validFromTime ?? null,
  validToTime: c.validToTime ?? null,
  validFromDate: c.validFromDate,
  validToDate: c.validToDate,
  perPlace: c.perPlace,
  delivery: c.delivery,
});

/** The campaign's deal at a published place, live at once: once per place, and only while the rounds reach. */
async function addPlace(ctx: MutationCtx, c: Doc<'campaigns'>, place: Doc<'places'>, weekdays: number[]) {
  if (place.status !== 'published') throw new ConvexError('bad place');
  const deals = await dealsOf(ctx, c._id);
  if (deals.some((d) => d.placeId === place._id)) throw new ConvexError('already joined');
  if (deals.length >= placesMax(c)) throw new ConvexError('campaign full');
  const dealId = await ctx.db.insert('deals', { ...campaignDeal(c, weekdays), placeId: place._id, campaignId: c._id, status: 'active' });
  await announce(ctx, 'deals', dealId);
  return dealId;
}

/** We may still add a place: the campaign is past its draft (a draft's deal would be live before the campaign is) and not over. */
const addable = async (ctx: QueryCtx, c: Doc<'campaigns'>, place: Doc<'places'>, now: number) =>
  c.status !== 'draft' && dealPhase(c, now, (await ctx.db.get(place.cityId))?.timezone ?? CITY_TZ) !== 'ended';

// --- Admin ---

/**
 * We add a place ourselves (the campaign's page, or the place's): any published place, also one without a venue
 * account, on all of the campaign's nights. Works on a closed campaign too: closed only stops venues joining on their own.
 */
export const adminJoin = mutation({
  args: { campaignId: v.id('campaigns'), placeId: v.id('places') },
  handler: async (ctx, { campaignId, placeId }) => {
    const user = await requireAdmin(ctx);
    const [c, place] = [await ctx.db.get(campaignId), await ctx.db.get(placeId)];
    if (!place) throw new ConvexError('bad place');
    if (!c || !(await addable(ctx, c, place, Date.now()))) throw new ConvexError('campaign closed');
    const dealId = await addPlace(ctx, c, place, c.validWeekdays);
    await audit(ctx, { user, asAdmin: true }, 'campaign.add', { organizerId: place.organizerId, target: dealId, detail: c.brand });
    return dealId;
  },
});

/** A place's page in the admin area: the campaigns it is in, and the ones we can add it to. */
export const forPlace = query({
  args: { placeId: v.string(), now: v.number() }, // from the URL: a bad id is an empty list
  handler: async (ctx, { placeId, now }) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('places', placeId);
    const place = id && (await ctx.db.get(id));
    if (!place) return [];
    const all = await ctx.db.query('campaigns').order('desc').take(MAX_CAMPAIGNS);
    const out = await Promise.all(
      all.map(async (c) => {
        const deals = await dealsOf(ctx, c._id);
        const joined = deals.some((d) => d.placeId === place._id);
        const free = !joined && place.status === 'published' && deals.length < placesMax(c) && (await addable(ctx, c, place, now));
        return joined || free ? { _id: c._id, look: lookOf(c), perk: c.perk, joined } : null;
      }),
    );
    return out.filter((o) => o !== null);
  },
});

export const adminList = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const all = await ctx.db.query('campaigns').order('desc').take(MAX_CAMPAIGNS);
    return Promise.all(
      all.map(async (c) => {
        const deals = await dealsOf(ctx, c._id);
        const rows = (await Promise.all(deals.map((d) => given(ctx, d._id)))).flat();
        return { ...terms(c), status: c.status, rounds: c.rounds, joined: deals.length, placesMax: placesMax(c), given: rows.length };
      }),
    );
  },
});

/** One campaign for its editor: every field, the venues that joined (the delivery list) and the brand's link token. */
export const adminGet = query({
  args: { id: v.string() }, // from the URL: a bad id is "not found", not a crash
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const campaignId = ctx.db.normalizeId('campaigns', id);
    const c = campaignId && (await ctx.db.get(campaignId));
    if (!c) return null;
    const deals = await dealsOf(ctx, c._id);
    const joined = await Promise.all(
      deals.map(async (d) => {
        const place = await ctx.db.get(d.placeId);
        return {
          dealId: d._id,
          placeId: d.placeId,
          placeName: place?.name ?? null,
          organizerId: place?.organizerId ?? null,
          validWeekdays: d.validWeekdays,
          status: d.status,
          stockAt: d.stockAt ?? null,
          given: (await given(ctx, d._id)).length,
        };
      }),
    );
    return { ...terms(c), line: c.line ?? null, status: c.status, rounds: c.rounds, placesMax: placesMax(c), reportToken: c.reportToken, joined };
  },
});

/** Where the editor POSTs the brand's logo; the returned storage id is then saved as `logoId`. */
export const uploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

/**
 * Create a campaign (as a draft) or change one. A change reaches the deals of the venues that already joined: the
 * terms are the campaign's, only the nights are theirs.
 */
export const save = mutation({
  args: { id: v.optional(v.id('campaigns')), ...fields },
  handler: async (ctx, { id, logoId, ...input }) => {
    const user = await requireAdmin(ctx);
    const old = id ? await ctx.db.get(id) : null;
    if (id && !old) throw new ConvexError('not found');
    const checked = checkCampaign(input);
    const logo = logoId === undefined ? { logoId: old?.logoId, logoUrl: old?.logoUrl } : logoId === null ? { logoId: undefined, logoUrl: undefined } : { logoId, logoUrl: (await ctx.storage.getUrl(logoId)) ?? undefined };
    const doc = { ...checked, ...logo };
    if (!old) {
      const campaignId = await ctx.db.insert('campaigns', { ...doc, status: 'draft', reportToken: newToken() });
      await audit(ctx, { user, asAdmin: true }, 'campaign.create', { target: campaignId, detail: doc.brand });
      return campaignId;
    }
    await ctx.db.patch(old._id, doc);
    for (const d of await dealsOf(ctx, old._id)) await ctx.db.patch(d._id, campaignDeal(doc, d.validWeekdays));
    await audit(ctx, { user, asAdmin: true }, 'campaign.update', { target: old._id, detail: doc.brand });
    return old._id;
  },
});

/** 'open': venues see it in Mein Place and can join. 'closed' or 'draft': no new venues; the deals that exist run on. */
export const setStatus = mutation({
  args: { id: v.id('campaigns'), status: v.union(v.literal('draft'), v.literal('open'), v.literal('closed')) },
  handler: async (ctx, { id, status }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(id))) throw new ConvexError('not found');
    await ctx.db.patch(id, { status });
    await audit(ctx, { user, asAdmin: true }, 'campaign.status', { target: id, detail: status });
  },
});

/** A campaign nobody joined can go; one with deals is closed instead, so its numbers stay. */
export const remove = mutation({
  args: { id: v.id('campaigns') },
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const c = await ctx.db.get(id);
    if (!c) return;
    if ((await dealsOf(ctx, id)).length) throw new ConvexError('campaign joined');
    if (c.logoId) await ctx.storage.delete(c.logoId);
    await ctx.db.delete(id);
    await audit(ctx, { user, asAdmin: true }, 'campaign.delete', { target: id, detail: c.brand });
  },
});

/** The delivery list's tick: the goods are at the venue (brought by us, or reported by the brand). */
export const setStock = mutation({
  args: { dealId: v.id('deals'), done: v.boolean() },
  handler: async (ctx, { dealId, done }) => {
    const user = await requireAdmin(ctx);
    const d = await ctx.db.get(dealId);
    if (!d?.campaignId) throw new ConvexError('not found');
    await ctx.db.patch(dealId, { stockAt: done ? Date.now() : undefined });
    await audit(ctx, { user, asAdmin: true }, 'campaign.stock', { target: dealId, detail: done ? 'there' : 'open' });
  },
});

// --- Venue (Mein Place) ---

/**
 * The campaigns a venue can see: open ones it can still join with one of its places, and the ones it is in, with how
 * many of its rounds are gone. Empty while we run none, so Mein Place shows nothing new.
 */
export const offers = query({
  args: { organizerId: v.string(), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const { organizer } = await gate(ctx, organizerId);
    const tz = (await ctx.db.get(organizer.cityId))?.timezone ?? CITY_TZ;
    const places = (
      await ctx.db
        .query('places')
        .withIndex('by_organizer', (q) => q.eq('organizerId', organizer._id))
        .take(50)
    ).filter((p) => p.status === 'published');
    const open = await ctx.db
      .query('campaigns')
      .withIndex('by_status', (q) => q.eq('status', 'open'))
      .take(MAX_CAMPAIGNS);
    const out = await Promise.all(
      open
        .filter((c) => dealPhase(c, now, tz) !== 'ended')
        .map(async (c) => {
          const deals = await dealsOf(ctx, c._id);
          const mine = deals.filter((d) => places.some((p) => p._id === d.placeId));
          const joined = await Promise.all(
            mine.map(async (d) => ({ dealId: d._id, placeId: d.placeId, status: d.status, stockAt: d.stockAt ?? null, given: (await given(ctx, d._id)).length })),
          );
          return {
            ...terms(c),
            joined,
            // Places of this venue that can still join: none once the rounds are promised to enough venues.
            places: deals.length >= placesMax(c) ? [] : places.filter((p) => !mine.some((d) => d.placeId === p._id)).map((p) => ({ _id: p._id, name: p.name })),
          };
        }),
    );
    return out.filter((o) => o.places.length || o.joined.length);
  },
});

/** Join a campaign with one place: makes the campaign's deal there, live at once (its content is ours, no review). */
export const join = mutation({
  args: { organizerId: v.string(), campaignId: v.id('campaigns'), placeId: v.string(), weekdays: v.array(v.number()) },
  handler: async (ctx, { organizerId, campaignId, placeId, weekdays }) => {
    const access = await gate(ctx, organizerId);
    const c = await ctx.db.get(campaignId);
    const id = ctx.db.normalizeId('places', placeId);
    const place = id && (await ctx.db.get(id));
    if (!place || place.organizerId !== access.organizer._id) throw new ConvexError('bad place');
    const tz = (await ctx.db.get(place.cityId))?.timezone ?? CITY_TZ;
    if (!c || c.status !== 'open' || dealPhase(c, Date.now(), tz) === 'ended') throw new ConvexError('campaign closed');
    if (!weekdays.some((w) => c.validWeekdays.includes(w))) throw new ConvexError('bad weekdays');
    const dealId = await addPlace(ctx, c, place, weekdays);
    await audit(ctx, access, 'campaign.join', { organizerId: access.organizer._id, target: dealId, detail: c.brand });
    return dealId;
  },
});

// --- The brand's report ---

/**
 * A campaign's numbers for its brand, by the private link. Only rounds activated in front of staff by real guests, the
 * count a fee would use; places by name (the brand delivers there or pays for them), never a guest. null: no such link.
 */
export const report = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    if (!isToken(token)) return null;
    const c = await ctx.db
      .query('campaigns')
      .withIndex('by_token', (q) => q.eq('reportToken', token))
      .unique();
    if (!c) return null;
    const deals = await dealsOf(ctx, c._id);
    const byWeekday = [0, 0, 0, 0, 0, 0, 0]; // Mon … Sun, by the night
    let people = 0;
    const byPlace = await Promise.all(
      deals.map(async (d) => {
        const rows = await given(ctx, d._id);
        for (const r of rows) {
          byWeekday[(new Date(r.day + 'T00:00:00Z').getUTCDay() + 6) % 7]++;
          people += r.groupSize;
        }
        return { name: (await ctx.db.get(d.placeId))?.name ?? null, given: rows.length };
      }),
    );
    return {
      ...terms(c),
      rounds: c.rounds,
      given: byPlace.reduce((n, p) => n + p.given, 0),
      people,
      byWeekday,
      byPlace: byPlace.sort((a, b) => b.given - a.given),
    };
  },
});
