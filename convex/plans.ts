import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation, query, type QueryCtx } from './_generated/server';
import { authUserId, optionalUser } from './lib/access';
import type { Doc, Id } from './_generated/dataModel';
import { dealFor } from './lib/age';
import { dealAt, publicDeal } from './lib/deals';
import { openAt } from './lib/hours';
import { imageFor } from './lib/images';
import { pushTo } from './lib/notify';
import { checkName, checkToken, dealNews, leading, MAX_VOTE_ROWS, MAX_VOTERS, newShareToken, optionOf, owns, saneAt, tally, type Viewer } from './lib/plan';
import { caller, countersOf, tryHit, tryHits } from './lib/rateLimit';
import { firstName, isAdult } from './lib/social';
import { CITY_TZ, DAY, deWhen, HOUR, MIN, wallClock } from './lib/time';
import { isToken } from './lib/token';

/**
 * A plan follows its planner (docs/tech/AGE.md): a planner too young for the deal gets its alcohol-free variant, or none.
 * The first tier at the top (what older builds read), every tier in `tiers` for the vote page's progress (SHARING.md "Deal progress").
 */
function planDeal(deal: Doc<'deals'>, plannerAge: number | undefined) {
  const d = publicDeal(deal);
  const first = d.tiers[0];
  if (!first) return null;
  const tiers = d.tiers.map(({ minGroupSize, perk }) => ({ minGroupSize, perk }));
  const free = d.alcoholFree && { ...d.alcoholFree.tiers[0], tiers: d.alcoholFree.tiers.map(({ minGroupSize, perk }) => ({ minGroupSize, perk })) };
  const pick = dealFor({ minGroupSize: first.minGroupSize, perk: first.perk, tiers, ageMin: d.ageMin, alcoholFree: free || null }, plannerAge);
  return pick && (pick.kind === 'full' ? pick.deal : { ...pick.deal, ageMin: null, alcoholFree: null });
}

/**
 * Compose: 2–5 published events and places, mixed → a plan with an unguessable share token. A place has no time of its
 * own, so with one the plan needs `at`: when the group would go (ignored for a plan of events only). No account needed:
 * `guestToken` is the device that makes it, which stays its planner. `age` = the planner's, if known. `name` = what the
 * vote page calls the planner; without it the account's first name, or later the name they vote with (`vote`, `setName`).
 */
export const create = mutation({
  args: {
    eventIds: v.array(v.id('events')),
    placeIds: v.optional(v.array(v.id('places'))),
    at: v.optional(v.number()),
    age: v.optional(v.number()),
    guestToken: v.optional(v.string()),
    name: v.optional(v.string()),
  },
  handler: async (ctx, { eventIds, age, guestToken, name, ...args }) => {
    if (age !== undefined && !(Number.isInteger(age) && age >= 0 && age <= 120)) throw new ConvexError('bad age');
    // No account needed, so a script could mint plans (crew pushes, `changes.audience`): per account, else per device
    // with a big cap per IP hash (lib/rateLimit.ts countersOf).
    if (!(await tryHits(ctx, await countersOf(await caller(ctx), 'plan', guestToken, 20, 20, 1000), HOUR))) throw new ConvexError('rate limited');
    const ids = [...new Set(eventIds)];
    const placeIds = [...new Set(args.placeIds)];
    const count = ids.length + placeIds.length;
    if (count < 2 || count > 5) throw new ConvexError('2–5 options');
    const events = await Promise.all(ids.map((id) => ctx.db.get(id)));
    if (events.some((e) => !e || e.status !== 'published')) throw new ConvexError('unknown event');
    const places = await Promise.all(placeIds.map((id) => ctx.db.get(id)));
    if (places.some((p) => !p || p.status !== 'published')) throw new ConvexError('unknown place');
    const cityId = (events[0] ?? places[0])!.cityId;
    if ([...events, ...places].some((x) => x!.cityId !== cityId)) throw new ConvexError('mixed cities');
    // Whether a place is open then is not checked here: the option says so (`view`), the planner decides.
    const at = placeIds.length > 0 ? args.at : undefined;
    if (placeIds.length > 0 && (at === undefined || !saneAt(at, Date.now()))) throw new ConvexError('bad time');

    const shareToken = newShareToken();
    const creator = await optionalUser(ctx);
    const creatorId = creator?._id;
    const creatorGuest = guestToken === undefined ? undefined : checkToken(guestToken);
    const creatorName = name !== undefined ? checkName(name) : firstName(creator?.name) || undefined;
    await ctx.db.insert('plans', {
      cityId,
      shareToken,
      eventIds: ids,
      // Unset on a plan of events only, as on every plan from before places.
      ...(placeIds.length > 0 && { placeIds, at }),
      status: 'open',
      creatorId,
      creatorGuest,
      creatorName,
      dealAge: age !== undefined && !isAdult(age) ? age : undefined,
    });
    return shareToken;
  },
});

const byToken = (ctx: QueryCtx, token: string) =>
  ctx.db
    .query('plans')
    .withIndex('by_token', (q) => q.eq('shareToken', token))
    .unique();

const votesOf = (ctx: QueryCtx, planId: Id<'plans'>) =>
  ctx.db
    .query('votes')
    .withIndex('by_plan_guest', (q) => q.eq('planId', planId))
    .take(MAX_VOTE_ROWS);

const isMine = (vote: Doc<'votes'>, { userId, guestToken }: Viewer) =>
  (!!guestToken && vote.guestToken === guestToken) || (!!userId && vote.userId === userId);

/**
 * A plan as the vote page and the "Pläne" tab show it. Votes inside a plan are always visible to its participants (no
 * public threshold): per option who would come, and `voters` = how many people voted at all. `winnerId` once it is fixed.
 * `mine` = the viewer is its planner and may fix or delete it; `myVotes` = the options the viewer picked.
 * `out` = who answered "Ich kann diesmal nicht" (`myOut`: the viewer did); `answered` = `voters` plus those.
 * Options are events, then places (`kind`), in one shape; every id here (`winnerId`, `myVotes`) is an option's, of
 * either kind. `at` = when the group would go, on a plan with a place (null otherwise).
 */
async function view(ctx: QueryCtx, plan: Doc<'plans'>, viewer: Viewer, pre: { city?: Promise<Doc<'cities'> | null>; votes?: Doc<'votes'>[] } = {}) {
  const [city, votes] = await Promise.all([pre.city ?? ctx.db.get(plan.cityId), pre.votes ?? votesOf(ctx, plan._id)]);
  const { people, names, out, answered } = tally(votes);
  const my = votes.filter((vote) => isMine(vote, viewer));
  // Never unset beside `placeIds` (`create`).
  const at = plan.at ?? plan._creationTime;
  const places = await Promise.all(
    (plan.placeIds ?? []).map(async (id) => {
      const place = await ctx.db.get(id);
      if (!place) return null;
      // Taken down since: it stays in the list as "gone", like a cancelled event, but shows nothing of itself any more.
      const live = place.status === 'published';
      const deal = live && city ? await dealAt(ctx, id, at, city.timezone) : null;
      const voters = names.get(id) ?? [];
      return {
        _id: place._id,
        kind: 'place' as const,
        title: place.name,
        // A place has no time of its own: the plan's evening.
        startsAt: at,
        isFree: place.tags.includes('free'),
        priceMin: null,
        priceLevel: place.priceLevel,
        categories: place.categories,
        cancelled: !live,
        moved: null,
        placeName: null,
        lat: live ? place.lat : null,
        lng: live ? place.lng : null,
        endsAt: null,
        // Closed then by its opening hours; unknown hours count as closed, as in the feed.
        closed: live && !!city && (!place.hours || !openAt(place.hours, wallClock(at, city.timezone))),
        deal: deal && planDeal(deal, plan.dealAge),
        ...(live ? await imageFor(ctx, place) : { image: null, noImage: false, credit: null, crop: null }),
        votes: voters.length,
        voters,
      };
    }),
  );
  const options = [
    ...(await Promise.all(
      plan.eventIds.map(async (id) => {
        const event = await ctx.db.get(id);
        if (!event || (event.status !== 'published' && event.status !== 'cancelled')) return null;
        const found = event.placeId ? await ctx.db.get(event.placeId) : null;
        const place = found?.status === 'published' ? found : null;
        const deal = place && city ? await dealAt(ctx, place._id, event.startsAt, city.timezone) : null;
        const voters = names.get(id) ?? [];
        return {
          _id: event._id,
          kind: 'event' as const,
          title: event.title,
          startsAt: event.startsAt,
          isFree: event.isFree,
          priceMin: event.priceMin ?? null,
          priceLevel: null,
          closed: false,
          categories: event.categories,
          cancelled: event.status === 'cancelled',
          // Moved after the plan was made (convex/changes.ts): guests without an account get no push, the page tells them.
          moved: event.changed && event.changed.at > plan._creationTime ? { time: event.changed.time, place: event.changed.place } : null,
          placeName: place?.name ?? null,
          // "Wie komm ich heim?" for the fixed option (docs/tech/TRANSIT.md): from where, after when.
          lat: place?.lat ?? null,
          lng: place?.lng ?? null,
          endsAt: event.endsAt ?? null,
          deal: deal && planDeal(deal, plan.dealAge),
          ...(await imageFor(ctx, event, place)),
          votes: voters.length,
          voters,
        };
      }),
    )),
    ...places,
  ].filter((o) => o !== null);
  // Fixed is fixed: the stored winner stays, even cancelled (the page says so). Older locked plans have none stored.
  const fixed = plan.winnerId ?? plan.winnerPlaceId;
  const winner = plan.status === 'locked' ? (options.find((o) => o._id === fixed) ?? (fixed ? null : leading(options))) : null;
  return {
    token: plan.shareToken,
    status: plan.status,
    mine: owns(plan, viewer),
    creatorName: plan.creatorName ?? null,
    at: plan.at ?? null,
    voters: people,
    answered,
    out,
    myVotes: my.flatMap((vote) => optionOf(vote) ?? []),
    myOut: my.some((vote) => !optionOf(vote)),
    options,
    winnerId: winner?._id ?? null,
  };
}

/** Vote page, share sheet and share card. */
export const get = query({
  // Token and guest token come from the URL / device: plain strings, bad values give null, not a throw.
  args: { token: v.string(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const plan = await byToken(ctx, token);
    return plan && view(ctx, plan, { userId: await authUserId(ctx), guestToken });
  },
});

/**
 * "Pläne" tab: the plans the signed-in user made or voted in, plus the ones this device knows (it made or opened them;
 * tokens kept locally, so the tab works without an account). A token is the plan's secret, same access rule as `get`.
 * Newest first. Whether a plan is over is the client's call (`planState`), so this query needs no clock.
 */
export const mine = query({
  args: { tokens: v.array(v.string()), guestToken: v.optional(v.string()) },
  handler: async (ctx, { tokens, guestToken }) => {
    const userId = await authUserId(ctx);
    const [own, voted, local] = await Promise.all([
      userId
        ? ctx.db
            .query('plans')
            .withIndex('by_creator', (q) => q.eq('creatorId', userId))
            .order('desc')
            .take(20)
        : [],
      userId
        ? ctx.db
            .query('votes')
            .withIndex('by_user', (q) => q.eq('userId', userId))
            .order('desc')
            .take(60)
        : [],
      Promise.all(tokens.filter(isToken).slice(0, 20).map((tok) => byToken(ctx, tok))),
    ]);
    const joined = await Promise.all([...new Set(voted.map((vote) => vote.planId))].map((id) => ctx.db.get(id)));
    const plans = [...new Map([...own, ...joined, ...local].filter((p) => p !== null).map((p) => [p._id, p])).values()]
      .sort((a, b) => b._creationTime - a._creationTime)
      .slice(0, 20);
    // Usually all in one city: read it once.
    const cities = new Map<Id<'cities'>, Promise<Doc<'cities'> | null>>();
    const cityOf = (id: Id<'cities'>) => cities.get(id) ?? cities.set(id, ctx.db.get(id)).get(id)!;
    return Promise.all(plans.map((plan) => view(ctx, plan, { userId, guestToken }, { city: cityOf(plan.cityId) })));
  },
});

/**
 * "Festmachen": the planner closes the vote, the option in front wins (`leading`). Needs a vote, so there is a winner.
 * It can't be reopened. Everyone signed in who voted hears it once (the sign-up prompt promises that), bar who fixed it.
 */
export const lock = mutation({
  args: { token: v.string(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const userId = await authUserId(ctx);
    const plan = await byToken(ctx, token);
    if (!plan || !owns(plan, { userId, guestToken })) throw new ConvexError('unknown plan');
    if (plan.status === 'locked') return;
    const [votes, city] = await Promise.all([votesOf(ctx, plan._id), ctx.db.get(plan.cityId)]);
    // An option taken down since never leads (`cancelled`, or gone from the view altogether).
    const winner = leading((await view(ctx, plan, { userId, guestToken }, { votes, city: Promise.resolve(city) })).options.filter((o) => o.votes > 0));
    if (!winner) throw new ConvexError('no votes');
    await ctx.db.patch(plan._id, { status: 'locked', ...(winner.kind === 'place' ? { winnerPlaceId: winner._id } : { winnerId: winner._id }) });

    const when = deWhen(winner.startsAt, city?.timezone ?? CITY_TZ);
    const told = new Set([plan.creatorId, ...votes.map((vote) => vote.userId)].filter((id): id is Id<'users'> => id !== undefined && id !== userId));
    // A place that won is the title itself: just the time then.
    // The mail goes to web voters, who have no push: it says it's the only one, so it never reads as the start of a newsletter.
    await pushTo(ctx, [...told], `Steht fest: ${winner.title}`, [when, winner.placeName].filter(Boolean).join(' · '), `/v/${token}`, {
      title: 'Steht fest.',
      lines: [[winner.title, when, winner.placeName].filter(Boolean).join(' · '), 'Jetzt nur noch hingehen.'],
      cta: 'Zum Plan ›',
      after: ['Wer noch kommt und wo genau es ist, steht im Plan.'],
      footer: 'Du hast bei diesem Plan abgestimmt, darum sagen wir dir, wie er ausgeht. Mehr Mails dazu kommen nicht.',
    });
  },
});

/**
 * "Wann?" in the share sheet: the planner moves the evening of a plan with a place. Only until the first answer is in:
 * a vote is a yes to that time.
 */
export const setAt = mutation({
  args: { token: v.string(), guestToken: v.optional(v.string()), at: v.number() },
  handler: async (ctx, { token, guestToken, at }) => {
    const plan = await byToken(ctx, token);
    if (!plan || !owns(plan, { userId: await authUserId(ctx), guestToken })) throw new ConvexError('unknown plan');
    if (plan.status !== 'open' || !plan.placeIds?.length || !saneAt(at, Date.now())) throw new ConvexError('bad time');
    if ((await votesOf(ctx, plan._id)).length > 0) throw new ConvexError('has votes');
    await ctx.db.patch(plan._id, { at });
  },
});

/** The planner's name on the vote page, set or changed by the planner. */
export const setName = mutation({
  args: { token: v.string(), guestToken: v.optional(v.string()), name: v.string() },
  handler: async (ctx, { token, guestToken, name }) => {
    const plan = await byToken(ctx, token);
    if (!plan || !owns(plan, { userId: await authUserId(ctx), guestToken })) throw new ConvexError('unknown plan');
    await ctx.db.patch(plan._id, { creatorName: checkName(name) });
  },
});

/**
 * The planner deletes the plan for everyone: its link stops working and its votes go. Anyone else only takes their own
 * votes back (the client then forgets the link). An unknown plan is fine: it is gone already.
 */
export const remove = mutation({
  args: { token: v.string(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const viewer = { userId: await authUserId(ctx), guestToken };
    const plan = await byToken(ctx, token);
    if (!plan) return;
    const all = owns(plan, viewer);
    const votes = await votesOf(ctx, plan._id);
    await Promise.all(votes.filter((vote) => all || isMine(vote, viewer)).map((vote) => ctx.db.delete(vote._id)));
    if (all) await ctx.db.delete(plan._id);
  },
});

/**
 * Guest vote: every option the person would come to, as a set. Sending it again replaces the old picks; none takes the
 * vote back. `out` = "Ich kann diesmal nicht": replaces the picks with one row without an option.
 * `eventIds` are option ids, events and places alike: the name is the wire format of POST /vote from before places.
 * The planner gets one push when somebody answers for the first time, changes (and taking back and voting again) are silent.
 * Internal: clients vote via POST /vote (convex/http.ts), which adds the IP hash for the rate limit.
 */
export const vote = internalMutation({
  args: {
    token: v.string(),
    guestToken: v.string(),
    displayName: v.string(),
    eventIds: v.array(v.string()),
    out: v.optional(v.boolean()),
    ipHash: v.string(),
    userId: v.optional(v.id('users')),
  },
  handler: async (ctx, rawArgs) => {
    // A banned account votes as a guest (lib/access.ts authUserId).
    const args = { ...rawArgs, userId: rawArgs.userId && !(await ctx.db.get(rawArgs.userId))?.bannedAt ? rawArgs.userId : undefined };
    // Per device and plan; the IP cap is for a whole group voting from one Wi-Fi (MAX_VOTERS, each changing their mind).
    const counters = await countersOf({ key: `ip:${args.ipHash}`, user: false }, `vote:${args.token}`, args.guestToken, 0, 20, 200);
    if (!(await tryHits(ctx, counters, 10 * MIN))) throw new ConvexError('rate limited');
    const guestToken = checkToken(args.guestToken);
    const displayName = checkName(args.displayName);
    const plan = await byToken(ctx, args.token);
    if (!plan || plan.status !== 'open') throw new ConvexError('plan closed');
    const out = args.out === true;
    const picked = (id: string) => !out && args.eventIds.includes(id);
    const events = plan.eventIds.filter(picked);
    const places = (plan.placeIds ?? []).filter(picked);
    const picks: string[] = [...events, ...places];
    if (!out && picks.length !== new Set(args.eventIds).size) throw new ConvexError('unknown option');

    const before = await votesOf(ctx, plan._id);
    const mine = before.filter((row) => row.guestToken === guestToken);
    const first = mine.length === 0 && (out || picks.length > 0);
    if (first && tally(before).answered >= MAX_VOTERS) throw new ConvexError('plan full');
    const userId = mine.find((row) => row.userId)?.userId ?? args.userId;
    for (const row of mine) {
      const option = optionOf(row);
      if (option ? picks.includes(option) : out) await ctx.db.patch(row._id, { displayName, userId });
      else await ctx.db.delete(row._id);
    }
    const fresh = { planId: plan._id, guestToken, displayName, userId };
    for (const eventId of events) if (!mine.some((row) => row.eventId === eventId)) await ctx.db.insert('votes', { ...fresh, eventId });
    for (const placeId of places) if (!mine.some((row) => row.placeId === placeId)) await ctx.db.insert('votes', { ...fresh, placeId });
    if (out && !mine.some((row) => !optionOf(row))) await ctx.db.insert('votes', fresh);

    // A planner without a name yet gets the one they answer with.
    const planner = plan.creatorGuest === guestToken || (!!userId && plan.creatorId === userId);
    if (planner && !plan.creatorName) await ctx.db.patch(plan._id, { creatorName: displayName });

    // The planner's own vote is no news to them. Taking a vote back and voting again is no news either: one push per
    // guest and plan a day (the marker goes with the daily rate-limit cleanup).
    if (!first || !plan.creatorId || planner) return;
    if (!(await tryHit(ctx, `told:${plan._id}:${guestToken}`, 1, DAY))) return;
    const { options } = await view(ctx, plan, { userId: null });
    // The deal is the news when this vote moved it (a tier reached, one short); else who is in front.
    const front = leading(options);
    const news = dealNews(options, picks) ?? (front ? `Vorn: ${front.title}` : 'Schau, wie es steht.');
    await pushTo(ctx, [plan.creatorId], `${displayName} ${out ? 'kann diesmal nicht' : 'hat abgestimmt'}`, news, `/v/${args.token}`);
  },
});

/** Daily (convex/crons.ts): delete plans older than 90 days with their votes. Other tables: convex/retention.ts. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const plans = await ctx.db
      .query('plans')
      .withIndex('by_creation_time', (q) => q.lt('_creationTime', Date.now() - 90 * DAY))
      .take(50);
    await Promise.all(
      plans.map(async (plan) => {
        const votes = await votesOf(ctx, plan._id);
        await Promise.all([...votes.map((vote) => ctx.db.delete(vote._id)), ctx.db.delete(plan._id)]);
      }),
    );
    // More left than one batch: continue right away instead of waiting a day.
    if (plans.length === 50) await ctx.scheduler.runAfter(0, internal.plans.cleanup, {});
  },
});
