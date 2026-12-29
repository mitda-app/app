// Brand-funded deals (docs/tech/CAMPAIGNS.md): admins set up a campaign, a venue joins it in Mein Place (that makes an
// ordinary deal at its place), the brand reads its numbers by a private link. Rules: convex/lib/campaign.ts.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { announce } from './follows';
import { placesOf } from './relations';
import { audit, gateManager as gate, requireAdmin } from './lib/access';
import { binItem } from './lib/bin';
import { campaignDeal, checkCampaign, full, LOW, lookOf, PLACES_MAX, placesMax, SHARE_MAX, shareOk } from './lib/campaign';
import { dealPhase } from './lib/deals';
import { notifyOrganizer, tellAdmins } from './lib/notify';
import { counted } from './lib/redeem';
import { CITY_TZ } from './lib/time';
import { isToken, newToken } from './lib/token';

// Twice what a venue's share can be (lib/campaign.ts `SHARE_MAX`): the rest is for trials and claims nobody used.
const SCAN = 2 * SHARE_MAX;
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
    .take(PLACES_MAX);

/**
 * `deals.given` of a campaign's deal: its rounds that count (lib/redeem.ts `counted`), kept so that no list has to read
 * them. Call it on every write that may change that; `after`: the row as it is from now on, null once it is deleted.
 */
export async function countRound(ctx: MutationCtx, before: Doc<'redemptions'>, after: Doc<'redemptions'> | null) {
  const by = Number(!!after && counted(after)) - Number(counted(before));
  if (!by) return;
  const d = await ctx.db.get(before.dealId);
  if (d?.campaignId) await ctx.db.patch(d._id, { given: (d.given ?? 0) + by });
}

/** The rows behind `deals.given`, for what a number can't say: which nights, how many people. */
async function givenRows(ctx: QueryCtx, dealId: Id<'deals'>) {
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

/** The share each venue was promised: the campaign's `perPlace`, or what we raised it to (`setShare`). */
const caps = (deals: Doc<'deals'>[]) => deals.map((d) => d.cap?.count ?? 0);

/** A push to every admin about one venue's round; it opens the campaign. */
async function tellUs(ctx: MutationCtx, d: Doc<'deals'>, body: string) {
  const place = await ctx.db.get(d.placeId);
  await tellAdmins(ctx, { title: d.brand?.name ?? d.title, body: `${place?.name ?? 'Place'}: ${body}` }, `/manage/admin/campaigns/${d.campaignId}`);
}

/**
 * After a round was handed over (convex/redemptions.ts): `left` of the venue's share remain. At `LOW` the venue and we
 * are told, so there is time to bring more; at none the deal ends, and the place shows its own deal again.
 */
export async function roundGiven(ctx: MutationCtx, d: Doc<'deals'>, left: number) {
  if (left <= 0) {
    await ctx.db.patch(d._id, { status: 'paused' });
    await tellUs(ctx, d, 'alle Runden vergeben, die Runde ist beendet');
  } else if (left === LOW) {
    await tellUs(ctx, d, `noch ${LOW} Runden`);
    const place = await ctx.db.get(d.placeId);
    if (place?.organizerId) await notifyOrganizer(ctx, place.organizerId, { kind: 'campaign.low', target: d._id, targetKind: 'deal', title: d.brand?.name ?? d.title, detail: String(LOW) });
  }
}

/** The goods are at the venue, or not (yet, any more). The round runs while they are there and rounds are left. */
async function setThere(ctx: MutationCtx, d: Doc<'deals'>, there: boolean) {
  if (d.binnedAt) throw new ConvexError('not found'); // in the bin: back only through the bin
  const left = (d.cap?.count ?? 0) - (d.given ?? 0);
  await ctx.db.patch(d._id, { stockAt: there ? Date.now() : undefined, stockOutAt: undefined, status: there && left > 0 ? 'active' : 'paused', resumeAt: undefined });
  if (there) await announce(ctx, 'deals', d._id);
}

/** The campaign's deal at a published place: once per place, and only while the rounds reach. */
async function addPlace(ctx: MutationCtx, c: Doc<'campaigns'>, place: Doc<'places'>, weekdays: number[]) {
  if (place.status !== 'published') throw new ConvexError('bad place');
  const deals = await dealsOf(ctx, c._id);
  if (deals.some((d) => d.placeId === place._id)) throw new ConvexError('already joined');
  if (full(c, caps(deals))) throw new ConvexError('campaign full');
  // Paused until the goods are there (`setThere`): nobody claims a round the bar can't pour yet.
  return ctx.db.insert('deals', { ...campaignDeal(c, weekdays), placeId: place._id, campaignId: c._id, status: 'paused' });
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
    const [c, place] = await Promise.all([ctx.db.get(campaignId), ctx.db.get(placeId)]);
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
    const all = (await ctx.db.query('campaigns').order('desc').take(MAX_CAMPAIGNS)).filter((c) => !c.binnedAt);
    const out = await Promise.all(
      all.map(async (c) => {
        const deals = await dealsOf(ctx, c._id);
        const joined = deals.some((d) => d.placeId === place._id);
        const free = !joined && place.status === 'published' && !full(c, caps(deals)) && (await addable(ctx, c, place, now));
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
    const all = (await ctx.db.query('campaigns').order('desc').take(MAX_CAMPAIGNS)).filter((c) => !c.binnedAt);
    return Promise.all(
      all.map(async (c) => {
        const deals = await dealsOf(ctx, c._id);
        return { ...terms(c), status: c.status, rounds: c.rounds, joined: deals.length, placesMax: placesMax(c), given: deals.reduce((n, d) => n + (d.given ?? 0), 0), first: await placesOf(ctx, deals) };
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
    if (!c || c.binnedAt) return null;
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
          stockOutAt: d.stockOutAt ?? null,
          share: d.cap?.count ?? c.perPlace,
          given: d.given ?? 0,
        };
      }),
    );
    return { ...terms(c), line: c.line ?? null, status: c.status, rounds: c.rounds, placesMax: placesMax(c), full: full(c, caps(deals)), reportToken: c.reportToken, joined };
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
 * terms are the campaign's, only the nights and the share are theirs.
 */
export const save = mutation({
  args: { id: v.optional(v.id('campaigns')), ...fields },
  handler: async (ctx, { id, logoId, ...input }) => {
    const user = await requireAdmin(ctx);
    const old = id ? await ctx.db.get(id) : null;
    if (id && (!old || old.binnedAt)) throw new ConvexError('not found'); // binned: back only through the bin
    const checked = checkCampaign(input);
    const logo = logoId === undefined ? { logoId: old?.logoId, logoUrl: old?.logoUrl } : logoId === null ? { logoId: undefined, logoUrl: undefined } : { logoId, logoUrl: (await ctx.storage.getUrl(logoId)) ?? undefined };
    const doc = { ...checked, ...logo };
    if (!old) {
      const campaignId = await ctx.db.insert('campaigns', { ...doc, status: 'draft', reportToken: newToken() });
      await audit(ctx, { user, asAdmin: true }, 'campaign.create', { target: campaignId, detail: doc.brand });
      return campaignId;
    }
    await ctx.db.patch(old._id, doc);
    // A venue keeps the share it was promised (and a refill): a new `perPlace` is for the venues that join from now on.
    for (const d of await dealsOf(ctx, old._id)) await ctx.db.patch(d._id, { ...campaignDeal(doc, d.validWeekdays), ...(d.cap && { cap: d.cap }) });
    // Its URL stands nowhere else: the deals just got the new look.
    if (old.logoId && old.logoId !== doc.logoId) await ctx.storage.delete(old.logoId);
    await audit(ctx, { user, asAdmin: true }, 'campaign.update', { target: old._id, detail: doc.brand });
    return old._id;
  },
});

/** 'open': venues see it in Mein Place and can join. 'closed' or 'draft': no new venues; the deals that exist run on. */
export const setStatus = mutation({
  args: { id: v.id('campaigns'), status: v.union(v.literal('draft'), v.literal('open'), v.literal('closed')) },
  handler: async (ctx, { id, status }) => {
    const user = await requireAdmin(ctx);
    const c = await ctx.db.get(id);
    if (!c || c.binnedAt) throw new ConvexError('not found');
    await ctx.db.patch(id, { status });
    await audit(ctx, { user, asAdmin: true }, 'campaign.status', { target: id, detail: status });
  },
});

/** A campaign nobody joined goes into the bin (convex/bin.ts); one with deals is closed instead, so its numbers stay. */
export const remove = mutation({
  args: { id: v.id('campaigns') },
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const c = await ctx.db.get(id);
    if (!c || c.binnedAt) return;
    return binItem(ctx, { user, asAdmin: true }, 'campaign', c); // 'campaign joined' (lib/binKinds/content.ts)
  },
});

/** The delivery list's tick: the goods are at the venue (brought by us, or reported by the brand). */
export const setStock = mutation({
  args: { dealId: v.id('deals'), done: v.boolean() },
  handler: async (ctx, { dealId, done }) => {
    const user = await requireAdmin(ctx);
    const d = await ctx.db.get(dealId);
    if (!d?.campaignId) throw new ConvexError('not found');
    await setThere(ctx, d, done);
    await audit(ctx, { user, asAdmin: true }, 'campaign.stock', { target: dealId, detail: done ? 'there' : 'open' });
  },
});

/**
 * A refill: one venue's share, raised (or lowered, to free rounds for others), inside the campaign's rounds. A venue
 * that has nothing left to pour (reported gone, or all given) waits for the new goods: its round starts again when
 * they are ticked as there.
 */
export const setShare = mutation({
  args: { dealId: v.id('deals'), count: v.number() },
  handler: async (ctx, { dealId, count }) => {
    const user = await requireAdmin(ctx);
    const d = await ctx.db.get(dealId);
    const c = d?.campaignId && (await ctx.db.get(d.campaignId));
    if (!d?.cap || !c) throw new ConvexError('not found');
    const done = d.given ?? 0;
    const others = (await dealsOf(ctx, c._id)).filter((x) => x._id !== d._id);
    if (!shareOk(c, caps(others), done, count)) throw new ConvexError('bad limit');
    const dry = d.stockOutAt !== undefined || done >= d.cap.count;
    await ctx.db.patch(d._id, { cap: { count, period: 'ever' }, ...(dry && { stockAt: undefined, stockOutAt: undefined }) });
    await audit(ctx, { user, asAdmin: true }, 'campaign.share', { target: dealId, detail: `${d.cap.count} → ${count}` });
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
          const joined = mine.map((d) => ({ dealId: d._id, placeId: d.placeId, status: d.status, stockAt: d.stockAt ?? null, stockOutAt: d.stockOutAt ?? null, share: d.cap?.count ?? c.perPlace, given: d.given ?? 0 }));
          return {
            ...terms(c),
            joined,
            // Places of this venue that can still join: none once the rounds are promised to enough venues.
            places: full(c, caps(deals)) ? [] : places.filter((p) => !mine.some((d) => d.placeId === p._id)).map((p) => ({ _id: p._id, name: p.name })),
          };
        }),
    );
    return out.filter((o) => o.places.length || o.joined.length);
  },
});

/** Join a campaign with one place: makes the campaign's deal there (its content is ours, no review). It runs once the goods are there. */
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

/**
 * The venue says where the goods are. `there`: they arrived, the round starts. Not `there`: they are gone before the
 * rounds were (broken, poured past the app, delivered short), so the round ends at once and we are told.
 */
export const stock = mutation({
  args: { organizerId: v.string(), dealId: v.string(), there: v.boolean() },
  handler: async (ctx, { organizerId, dealId, there }) => {
    const access = await gate(ctx, organizerId);
    const id = ctx.db.normalizeId('deals', dealId);
    const d = id && (await ctx.db.get(id));
    const place = d && (await ctx.db.get(d.placeId));
    if (!d?.campaignId || place?.organizerId !== access.organizer._id) throw new ConvexError('not found');
    const isThere = d.stockAt !== undefined && d.stockOutAt === undefined;
    if (there === isThere) return;
    if (there) await setThere(ctx, d, true);
    else {
      await ctx.db.patch(d._id, { stockOutAt: Date.now(), status: 'paused', resumeAt: undefined });
      await tellUs(ctx, d, `Ware ist alle (${d.given ?? 0} von ${d.cap?.count ?? 0} Runden vergeben)`);
    }
    await audit(ctx, access, 'campaign.stock', { organizerId: access.organizer._id, target: d._id, detail: there ? 'there' : 'out' });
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
    if (!c || c.binnedAt) return null;
    const deals = await dealsOf(ctx, c._id);
    const byWeekday = [0, 0, 0, 0, 0, 0, 0]; // Mon … Sun, by the night
    let people = 0;
    const byPlace = await Promise.all(
      deals.map(async (d) => {
        const rows = await givenRows(ctx, d._id);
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
