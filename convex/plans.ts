import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation, query, type QueryCtx } from './_generated/server';
import { authUserId } from './lib/access';
import type { Doc, Id } from './_generated/dataModel';
import { dealFor } from './lib/age';
import { activeDeal, dealTeaser, dealValidAt } from './lib/deals';
import { openAt } from './lib/hours';
import { imageFor } from './lib/images';
import { pushTo } from './lib/notify';
import { checkName, checkToken, leading, MAX_VOTE_ROWS, MAX_VOTERS, newShareToken, optionOf, saneAt, tally } from './lib/plan';
import { caller, countersOf, tryHit, tryHits } from './lib/rateLimit';
import { firstName } from './lib/social';
import { wallClock } from './lib/time';

const DAY = 24 * 60 * 60 * 1000;

/** A plan follows its planner (docs/tech/AGE.md): a planner too young for the deal gets its alcohol-free variant, or none. */
function planDeal(deal: Doc<'deals'>, plannerAge: number | undefined) {
  const t = dealTeaser(deal);
  if (!t.firstTier) return null;
  const { minGroupSize, perk } = t.firstTier;
  const pick = dealFor({ minGroupSize, perk, ageMin: t.ageMin, alcoholFree: t.alcoholFree?.firstTier ?? null }, plannerAge);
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
    if (!(await tryHits(ctx, await countersOf(await caller(ctx), 'plan', guestToken, 20, 20, 1000), 60 * 60 * 1000))) throw new ConvexError('rate limited');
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
    const creatorId = (await authUserId(ctx)) ?? undefined;
    const creatorGuest = guestToken === undefined ? undefined : checkToken(guestToken);
    const creatorName = name !== undefined ? checkName(name) : firstName(creatorId && (await ctx.db.get(creatorId))?.name) || undefined;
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
      dealAge: age !== undefined && age < 18 ? age : undefined,
    });
    return shareToken;
  },
});

type Viewer = { userId: Id<'users'> | null; guestToken?: string };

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

/** The planner: the account that made the plan, or the device that made it. The share token is no proof, every voter has it. */
const owns = (plan: Doc<'plans'>, { userId, guestToken }: Viewer) =>
  (!!userId && plan.creatorId === userId) || (!!guestToken && plan.creatorGuest === guestToken);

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
async function view(ctx: QueryCtx, plan: Doc<'plans'>, viewer: Viewer) {
  const [city, votes] = await Promise.all([ctx.db.get(plan.cityId), votesOf(ctx, plan._id)]);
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
      const deal = live ? await activeDeal(ctx, id) : null;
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
        // Its known opening hours say it is closed then. Unknown hours make no claim.
        closed: live && !!place.hours && !!city && !openAt(place.hours, wallClock(at, city.timezone)),
        deal: deal && city && dealValidAt(deal, at, city.timezone) ? planDeal(deal, plan.dealAge) : null,
        ...(live ? await imageFor(ctx, place) : { image: null, noImage: false, credit: null }),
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
        const deal = place ? await activeDeal(ctx, place._id) : null;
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
          deal: deal && city && dealValidAt(deal, event.startsAt, city.timezone) ? planDeal(deal, plan.dealAge) : null,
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
    const own = userId
      ? await ctx.db
          .query('plans')
          .withIndex('by_creator', (q) => q.eq('creatorId', userId))
          .order('desc')
          .take(20)
      : [];
    const voted = userId
      ? await ctx.db
          .query('votes')
          .withIndex('by_user', (q) => q.eq('userId', userId))
          .order('desc')
          .take(60)
      : [];
    const joined = await Promise.all([...new Set(voted.map((vote) => vote.planId))].map((id) => ctx.db.get(id)));
    const local = await Promise.all(
      tokens
        .filter((tok) => /^[\w-]{16,64}$/.test(tok))
        .slice(0, 20)
        .map((tok) => byToken(ctx, tok)),
    );
    const plans = [...new Map([...own, ...joined, ...local].filter((p) => p !== null).map((p) => [p._id, p])).values()]
      .sort((a, b) => b._creationTime - a._creationTime)
      .slice(0, 20);
    return Promise.all(plans.map((plan) => view(ctx, plan, { userId, guestToken })));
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
    const votes = await votesOf(ctx, plan._id);
    // An option taken down since never leads (`cancelled`, or gone from the view altogether).
    const winner = leading((await view(ctx, plan, { userId, guestToken })).options.filter((o) => o.votes > 0));
    if (!winner) throw new ConvexError('no votes');
    await ctx.db.patch(plan._id, { status: 'locked', ...(winner.kind === 'place' ? { winnerPlaceId: winner._id } : { winnerId: winner._id }) });

    const city = await ctx.db.get(plan.cityId);
    const when = new Intl.DateTimeFormat('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: city?.timezone ?? 'Europe/Berlin' }).format(winner.startsAt);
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
    const votes = await ctx.db
      .query('votes')
      .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
      .collect();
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
    if (!(await tryHits(ctx, counters, 10 * 60 * 1000))) throw new ConvexError('rate limited');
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
    const front = leading((await view(ctx, plan, { userId: null })).options);
    await pushTo(ctx, [plan.creatorId], `${displayName} ${out ? 'kann diesmal nicht' : 'hat abgestimmt'}`, front ? `Vorn: ${front.title}` : 'Schau, wie es steht.', `/v/${args.token}`);
  },
});

/** Daily (convex/crons.ts): delete plans older than 90 days with their votes, and stale rate-limit rows. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - 90 * DAY;
    const plans = await ctx.db
      .query('plans')
      .withIndex('by_creation_time', (q) => q.lt('_creationTime', cutoff))
      .take(50);
    for (const plan of plans) {
      const votes = await ctx.db
        .query('votes')
        .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
        .collect();
      await Promise.all(votes.map((vote) => ctx.db.delete(vote._id)));
      await ctx.db.delete(plan._id);
    }
    // By window, not creation: a key that is still hit keeps its old row, which must not block the batch.
    const limits = await ctx.db
      .query('rateLimits')
      .withIndex('by_window', (q) => q.lt('windowStart', Date.now() - DAY))
      .take(500);
    await Promise.all(limits.map((l) => ctx.db.delete(l._id)));
    // Privacy policy promise: audit entries and redemptions go after 3 years.
    const old = Date.now() - 3 * 365 * DAY;
    const logs = await ctx.db.query('auditLog').withIndex('by_creation_time', (q) => q.lt('_creationTime', old)).take(200);
    const redeemed = await ctx.db.query('redemptions').withIndex('by_creation_time', (q) => q.lt('_creationTime', old)).take(200);
    await Promise.all([...logs, ...redeemed].map((r) => ctx.db.delete(r._id)));
    // More left than one batch: continue right away instead of waiting a day.
    if (plans.length === 50 || limits.length === 500 || logs.length === 200 || redeemed.length === 200) await ctx.scheduler.runAfter(0, internal.plans.cleanup, {});
  },
});
