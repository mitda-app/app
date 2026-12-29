// "Wie war's?" (docs/tech/VISITS.md): the morning after a night out, one question about the event or place the person
// probably went to. The rules (hints, nights, the order and cap of the cards) are pure and tested in convex/lib/visits.ts.
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { townName } from "./cities";
import { noteMates, openMates } from "./crew";
import { authUserId, requireUser } from "./lib/access";
import { imageFor } from "./lib/images";
import { isOn } from "./lib/items";
import { pushTo } from "./lib/notify";
import { tryHit } from "./lib/rateLimit";
import { MAX_VOTE_ROWS } from "./lib/plan";
import { activated } from "./lib/redeem";
import { NOT_HELD } from "./lib/report";
import { pushTooYoung } from "./lib/social";
import { DAY, endOf, nightOf, wallClock } from "./lib/time";
import { isToken } from "./lib/token";
import {
  askable,
  asks,
  awayWindow,
  COLLECT_HOURS,
  dedupe,
  nearWindow,
  isYesterday,
  jobNight,
  KEEP_DAYS,
  nightBounds,
  pick,
  planGoers,
  PUSH_HOUR,
  pushes,
  ratingV,
  revierOf,
  stronger,
  sure,
  thingKey,
  wentAlong,
  type Hint,
} from "./lib/visits";

// shortcut: the morning job reads each source up to CAP rows in one transaction per city (plans: those whose evening is
// tonight or later); fine for a few small cities. Past that (the job logs it), page it. Lists are paged (`collectLists`).
const CAP = 2000;
const LIST_PAGE = 500;

type Thing = {
  eventId?: Id<"events">;
  placeId?: Id<"places">;
  seriesId?: Id<"eventSeries">;
};
type Seen = Thing & { userId: Id<"users">; day: string; hint: Hint };

/** The published event or place a visit is about, and its city's timezone. Null once it is gone or taken down: then nobody is asked. */
async function about(ctx: QueryCtx, thing: Thing) {
  const event = thing.eventId ? await ctx.db.get(thing.eventId) : null;
  if (thing.eventId && !(event && isOn(event))) return null;
  const placeId = event ? event.placeId : thing.placeId;
  const found = placeId ? await ctx.db.get(placeId) : null;
  const place = found?.status === "published" ? found : null;
  const doc = event ?? place;
  const city = doc && (await ctx.db.get(doc.cityId));
  return doc && city
    ? {
        event,
        place,
        doc,
        name: event?.title ?? place!.name,
        tz: city.timezone,
      }
    : null;
}

/**
 * A fixed plan as a hint for one viewer, who may have no account (the device that made it or voted counts): what won
 * and on which night. Null when the plan says nothing about them. The token is the plan's secret, as in `plans.get`.
 */
async function planHint(
  ctx: QueryCtx,
  token: string,
  viewer: { userId: Id<"users"> | null; guestToken?: string },
) {
  if (!isToken(token)) return null;
  const plan = await ctx.db
    .query("plans")
    .withIndex("by_token", (q) => q.eq("shareToken", token))
    .unique();
  if (plan?.status !== "locked") return null;
  const event = plan.winnerId ? await ctx.db.get(plan.winnerId) : null;
  // A place has no time of its own: the plan carries the evening.
  const at = event ? event.startsAt : plan.winnerPlaceId ? plan.at : undefined;
  const city = await ctx.db.get(plan.cityId);
  if (at === undefined || !city || plan._creationTime >= at) return null; // made after it began: a night can't be claimed after the fact
  const votes = await ctx.db
    .query("votes")
    .withIndex("by_plan_guest", (q) => q.eq("planId", plan._id))
    .take(MAX_VOTE_ROWS);
  if (!wentAlong(plan, votes, viewer)) return null;
  return {
    eventId: event?._id,
    placeId: event ? event.placeId : plan.winnerPlaceId,
    seriesId: event?.seriesId,
    day: nightOf(at, city.timezone),
  };
}

async function rowOf(
  ctx: QueryCtx,
  userId: Id<"users">,
  thing: Thing & { day: string },
) {
  const night = await ctx.db
    .query("visits")
    .withIndex("by_user_day", (q) =>
      q.eq("userId", userId).eq("day", thing.day),
    )
    .take(50);
  return night.find((row) => thingKey(row) === thingKey(thing)) ?? null;
}

/** One row per person, thing and night: a new sign only ever makes that row surer. */
async function note(
  ctx: MutationCtx,
  { userId, eventId, placeId, seriesId, day, hint }: Seen,
) {
  const row = await rowOf(ctx, userId, { eventId, placeId, day });
  if (!row)
    return ctx.db.insert("visits", {
      userId,
      eventId,
      placeId,
      seriesId,
      day,
      hint,
    });
  if (stronger(hint, row.hint) !== row.hint)
    await ctx.db.patch(row._id, { hint });
  return row._id;
}

/**
 * The cards at the top of the Pläne tab: up to three things the viewer probably went to on a night that is over and at
 * most a week ago, surest first. For an account: its unanswered `visits` rows. For everyone, guests too: the fixed plans
 * this device knows (`tokens`, `guestToken`, as in `plans.mine`), so a guest sees the card and signs up to answer.
 * `visitId` or `token` is what `answer` takes. `now`: the client's clock, by the hour. `image`, `noImage`, `credit` and
 * `crop` are `imageFor`'s, as on a feed card (since 1.46; older builds ignore them).
 */
export const pending = query({
  args: {
    tokens: v.array(v.string()),
    guestToken: v.optional(v.string()),
    now: v.number(),
  },
  handler: async (ctx, { tokens, guestToken, now }) => {
    const userId = await authUserId(ctx);
    // A day more than the rule needs: the exact cut is `askable`, in the thing's own timezone.
    const since = new Date(now - (KEEP_DAYS + 2) * DAY)
      .toISOString()
      .slice(0, 10);
    const rows = userId
      ? await ctx.db
          .query("visits")
          .withIndex("by_user_day", (q) =>
            q.eq("userId", userId).gte("day", since),
          )
          .take(200)
      : [];
    const hints = await Promise.all(
      tokens
        .slice(0, 20)
        .map(async (token) => ({
          token,
          hint: await planHint(ctx, token, { userId, guestToken }),
        })),
    );
    // A thing with a row is that row's business, answered or not, and an `away` row is a no.
    const known = new Set(rows.map((row) => `${thingKey(row)}|${row.day}`));
    const candidates = [
      ...rows
        .filter((row) => !row.rating && asks(row.hint))
        .map((row) => ({
          visitId: row._id as Id<"visits"> | null,
          token: null as string | null,
          eventId: row.eventId,
          placeId: row.placeId,
          day: row.day,
          hint: row.hint,
        })),
      ...hints.flatMap(({ token, hint }) =>
        hint && !known.has(`${thingKey(hint)}|${hint.day}`)
          ? [
              {
                visitId: null,
                token,
                eventId: hint.eventId,
                placeId: hint.placeId,
                day: hint.day,
                hint: "plan" as const,
              },
            ]
          : [],
      ),
    ];
    const askableNow = (
      await Promise.all(
        candidates.map(async (c) => ({ ...c, at: await about(ctx, c) })),
      )
    ).flatMap((c) =>
      c.at && askable(c.day, now, c.at.tz) ? [{ ...c, at: c.at }] : [],
    );
    const picked = pick(askableNow);
    // After a round night (whatever hint won): the others of the round, for "Gerne wieder?" (convex/crew.ts `again`).
    const mates = await Promise.all(
      picked.map((c) =>
        userId && c.eventId
          ? openMates(ctx, userId, c.eventId, c.day)
          : [],
      ),
    );
    // The night's picture, as the feed shows it (an event without one takes its place's).
    const pictures = await Promise.all(
      picked.map(({ at }) => imageFor(ctx, at.doc, at.event ? at.place : null)),
    );
    return picked.map(({ at, ...c }, i) => ({
      ...pictures[i],
      key: `${thingKey(c)}|${c.day}`,
      visitId: c.visitId,
      token: c.token,
      kind: at.event ? ("event" as const) : ("place" as const),
      eventId: at.event?._id ?? null,
      placeId: at.place?._id ?? null,
      seriesId: at.event?.seriesId ?? null,
      title: at.name,
      placeName: at.event ? (at.place?.name ?? null) : null,
      categories: at.doc.categories,
      day: c.day,
      yesterday: isYesterday(c.day, now, at.tz),
      hint: c.hint,
      // Not sure they went: the card asks "Warst du dabei?" before how it was.
      sure: sure(c.hint),
      mates: mates[i],
    }));
  },
});

/**
 * "Dein Revier" in Konto (since 1.47): the places the account was at, the last one first, each with the last event it
 * was at there (`lastTitle`, null after only a deal or when that event is gone) and its night (`lastDay`), plus how
 * many nights out and group deals in all. Read from the `visits` rows, which are kept three years: a row counts when
 * it was answered with anything but "War nicht da", or its sign was sure (`wasThere`). A place that is no longer
 * published is left out of the list. Null signed out. Pictures as on a feed card (`imageFor`).
 */
export const revier = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    if (!userId) return null;
    // shortcut: the newest 500 rows (years of going out); page it when somebody gets there.
    const rows = await ctx.db
      .query("visits")
      .withIndex("by_user_day", (q) => q.eq("userId", userId))
      .order("desc")
      .take(500);
    const { places, nights, deals } = revierOf(rows);
    const listed = await Promise.all(
      places.slice(0, 60).map(async (p) => {
        const place = await ctx.db.get(p.placeId as Id<"places">);
        if (place?.status !== "published") return null;
        const event = p.lastEvent?.eventId
          ? await ctx.db.get(p.lastEvent.eventId)
          : null;
        return {
          ...(await imageFor(ctx, place)),
          placeId: place._id,
          cityId: place.cityId,
          name: place.name,
          town: await townName(ctx, place),
          categories: place.categories,
          nights: p.nights,
          loved: p.loved,
          lastDay: event ? p.lastEvent!.day : p.lastDay,
          lastTitle: event?.title ?? null,
        };
      }),
    );
    return { places: listed.filter((p) => p !== null), nights, deals };
  },
});

/**
 * One tap on a card. Needs an account. `visitId`: the row asked about; else `token` (+ the device's `guestToken`): a
 * fixed plan that says the person went, which is what a guest's card stands on until they sign in.
 * 'notHeld' = "Fand nicht statt": files a report for the admins (convex/reports.ts) and is kept as 'absent'.
 * Only for a night that is over and at most a week ago, so nobody rates ahead or digs up old nights.
 */
export const answer = mutation({
  args: {
    visitId: v.optional(v.id("visits")),
    token: v.optional(v.string()),
    guestToken: v.optional(v.string()),
    rating: v.union(ratingV, v.literal("notHeld")),
  },
  handler: async (ctx, { visitId, token, guestToken, rating }) => {
    const user = await requireUser(ctx);
    const row = visitId ? await ctx.db.get(visitId) : null;
    const own = row?.userId === user._id ? row : null;
    const seen =
      own ??
      (token
        ? await planHint(ctx, token, { userId: user._id, guestToken })
        : null);
    const at = seen && (await about(ctx, seen));
    if (!seen || !at || !askable(seen.day, Date.now(), at.tz))
      throw new ConvexError("not found");
    const id =
      own?._id ??
      (await note(ctx, {
        userId: user._id,
        eventId: seen.eventId,
        placeId: seen.placeId,
        seriesId: seen.seriesId,
        day: seen.day,
        hint: "plan",
      }));
    // The report queue decides; nothing is hidden by itself. Signed in, so the daily limit is per account and the IP hash is unused.
    if (
      rating === "notHeld" &&
      own?.rating !== "absent" &&
      (await tryHit(ctx, `notHeld:${user._id}`, 3, DAY))
    )
      await ctx
        .runMutation(internal.reports.send, {
          kind: at.event ? "event" : "place",
          id: at.doc._id,
          reason: NOT_HELD,
          ipHash: "visit",
          userId: user._id,
        })
        .catch(() => null); // the day's report limit is used up: the answer still counts
    await ctx.db.patch(id, {
      rating: rating === "notHeld" ? "absent" : rating,
    });
    return null;
  },
});

/**
 * The signs only the device knows: the person tapped "In den Kalender", their phone was at the place while the event
 * ran, or clearly elsewhere in its first half (decided on the device, src/hooks/use-visit-hint.ts: the position itself
 * is never sent). Signed in only; anything else is silently nothing.
 */
export const hint = mutation({
  args: {
    eventId: v.string(),
    kind: v.union(v.literal("calendar"), v.literal("near"), v.literal("away")),
  },
  handler: async (ctx, { eventId, kind }) => {
    const userId = await authUserId(ctx);
    const id = ctx.db.normalizeId("events", eventId);
    const event = id && (await ctx.db.get(id));
    if (!userId || !event || !isOn(event)) return null;
    if (!(await tryHit(ctx, `visit:${userId}`, 40, DAY))) return null; // `rowOf` finds a night's row among 50
    const now = Date.now();
    // "near" only while it runs, "away" only in its first half, "calendar" only until it is over: a night can't be claimed after the fact.
    const open =
      kind === "near"
        ? nearWindow(event, now)
        : kind === "away"
          ? awayWindow(event, now)
          : now <= endOf(event);
    if (!open) return null;
    const city = await ctx.db.get(event.cityId);
    if (city)
      await note(ctx, {
        userId,
        eventId: event._id,
        placeId: event.placeId,
        seriesId: event.seriesId,
        day: nightOf(event.startsAt, city.timezone),
        hint: kind,
      });
    return null;
  },
});

/**
 * The events the signed-in person has a sign for that run around `now` (the client's clock, by the quarter hour), with
 * where they are: the device checks its position against them on every return to the app (`useTonightHint`) and sends
 * "near" or "away". Saved, planned (made or voted for the winner), in a round, or already a row (a calendar tap).
 * Empty signed out.
 */
export const tonight = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    // shortcut: the newest rows of each source, enough for one person's week; a heavy planner's oldest plans are not looked at.
    const [lists, made, votes, hosted, joined, rows] = await Promise.all([
      ctx.db
        .query("lists")
        .withIndex("by_owner", (q) => q.eq("ownerId", userId))
        .take(50),
      ctx.db
        .query("plans")
        .withIndex("by_creator", (q) => q.eq("creatorId", userId))
        .order("desc")
        .take(20),
      ctx.db
        .query("votes")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .take(20),
      ctx.db
        .query("rounds")
        .withIndex("by_host", (q) => q.eq("hostId", userId))
        .order("desc")
        .take(10),
      ctx.db
        .query("roundMembers")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .take(10),
      ctx.db
        .query("visits")
        .withIndex("by_user_day", (q) =>
          q
            .eq("userId", userId)
            .gte("day", new Date(now - 2 * DAY).toISOString().slice(0, 10)),
        )
        .take(50),
    ]);
    const voted = await Promise.all(
      votes.map((vote) => ctx.db.get(vote.planId)),
    );
    const planned = [...made, ...voted].flatMap((plan) => {
      if (plan?.status !== "locked" || !plan.winnerId) return []; // a place that won has no hours to be near in
      const goes =
        plan.creatorId === userId ||
        votes.some(
          (vote) => vote.planId === plan._id && vote.eventId === plan.winnerId,
        );
      return goes ? [plan.winnerId] : [];
    });
    const rounds = await Promise.all(
      joined
        .filter((m) => m.status === "accepted")
        .map((m) => ctx.db.get(m.roundId)),
    );
    const ids = new Set<string>([
      ...lists.flatMap((list) =>
        list.items
          .filter((item) => item.kind === "event")
          .map((item) => item.id),
      ),
      ...planned,
      ...[...hosted, ...rounds].flatMap((round) =>
        round ? [round.eventId] : [],
      ),
      ...rows.flatMap((row) => (row.eventId ? [row.eventId] : [])),
    ]);
    const found = await Promise.all(
      [...ids].map(async (raw) => {
        const id = ctx.db.normalizeId("events", raw);
        const event = id && (await ctx.db.get(id));
        if (!event || event.status !== "published" || !nearWindow(event, now))
          return null;
        const place = event.placeId ? await ctx.db.get(event.placeId) : null;
        if (!place) return null;
        return {
          eventId: event._id,
          startsAt: event.startsAt,
          endsAt: event.endsAt ?? null,
          place: {
            lat: place.lat,
            lng: place.lng,
            radiusM: place.radiusM ?? null,
            entrances: place.entrances ?? null,
          },
        };
      }),
    );
    return found.filter((x) => x !== null);
  },
});

/**
 * For the crew line (convex/crew.ts `signals`): where this person has been and said "super" or "okay". `placeId`: the
 * place, also for an event there; `later`: the other dates of the event's series after that night.
 */
export async function visitedBy(ctx: QueryCtx, userId: Id<"users">) {
  // shortcut: a member's 30 newest nights, one series lookup per rated event; goes with the per-item index crew.signals asks for.
  const rows = await ctx.db
    .query("visits")
    .withIndex("by_user_day", (q) => q.eq("userId", userId))
    .order("desc")
    .take(30);
  return Promise.all(
    rows
      .filter((row) => row.rating === "super" || row.rating === "okay")
      .map(async (row) => {
        const { seriesId } = row;
        const dates = seriesId
          ? await ctx.db
              .query("events")
              .withIndex("by_series_occurrence", (q) =>
                q.eq("seriesId", seriesId).gt("occurrence", row.day),
              )
              .take(20)
          : [];
        return {
          loved: row.rating === "super",
          placeId: row.placeId,
          later: dates.filter((e) => e._id !== row.eventId).map((e) => e._id),
        };
      }),
  );
}

// --- The morning job ---

/**
 * Reads what a night left behind and keeps it as `visits` rows, because most of it does not last: rounds go a day after
 * the event, Heimweg reminders the same morning, plans after 90 days. Safe to run again: rows are per person, thing and night.
 */
async function tonightOf(ctx: QueryCtx, city: Doc<"cities">, day: string) {
  const [from, to] = nightBounds(day, city.timezone);
  const tonight = await ctx.db
    .query("events")
    .withIndex("by_city_status_start", (q) =>
      q
        .eq("cityId", city._id)
        .eq("status", "published")
        .gte("startsAt", from)
        .lt("startsAt", to),
    )
    .take(CAP);
  return { from, to, tonight, events: new Map(tonight.map((e) => [e._id as string, e])) };
}

async function collect(ctx: MutationCtx, city: Doc<"cities">, day: string) {
  const { from, to, tonight, events } = await tonightOf(ctx, city, day);
  const found: Seen[] = [];
  const atEvent = (userId: Id<"users">, id: string, hint: Hint) => {
    const e = events.get(id);
    if (e)
      found.push({
        userId,
        eventId: e._id,
        placeId: e.placeId,
        seriesId: e.seriesId,
        day,
        hint,
      });
  };
  const here = new Map<Id<"places">, boolean>();
  const atPlace = async (userId: Id<"users">, id: Id<"places">, hint: Hint) => {
    if (!here.has(id))
      here.set(id, (await ctx.db.get(id))?.cityId === city._id);
    if (here.get(id)) found.push({ userId, placeId: id, day, hint });
  };

  const [redemptions, plans, rounds, reminders] = await Promise.all([
    ctx.db
      .query("redemptions")
      .withIndex("by_creation_time", (q) =>
        q.gte("_creationTime", from).lt("_creationTime", to),
      )
      .take(CAP),
    // A plan's `endsAt` is its latest option's start, so a plan won by tonight's event or place ends tonight or later.
    ctx.db
      .query("plans")
      .withIndex("by_ends", (q) => q.gte("endsAt", from))
      .take(CAP),
    ctx.db
      .query("rounds")
      .withIndex("by_start", (q) => q.gte("startsAt", from).lt("startsAt", to))
      .take(CAP),
    ctx.db.query("homeReminders").take(CAP),
  ]);

  for (const r of redemptions)
    if (activated(r) && r.day === day && r.userId)
      await atPlace(r.userId, r.placeId, "redeem");

  for (const plan of plans) {
    if (plan.status !== "locked" || plan.cityId !== city._id) continue;
    const thatNight = plan.winnerId
      ? events.has(plan.winnerId)
      : !!plan.winnerPlaceId &&
        plan.at !== undefined &&
        plan.at >= from &&
        plan.at < to;
    if (
      !thatNight ||
      plan._creationTime >=
        (plan.winnerId ? events.get(plan.winnerId)!.startsAt : plan.at!)
    )
      continue; // as in `planHint`
    const votes = await ctx.db
      .query("votes")
      .withIndex("by_plan_guest", (q) => q.eq("planId", plan._id))
      .take(MAX_VOTE_ROWS);
    for (const userId of planGoers(plan, votes)) {
      if (plan.winnerId) atEvent(userId, plan.winnerId, "plan");
      else await atPlace(userId, plan.winnerPlaceId!, "plan");
    }
  }

  for (const round of rounds) {
    if (!events.has(round.eventId)) continue;
    const members = await ctx.db
      .query("roundMembers")
      .withIndex("by_round_status", (q) =>
        q.eq("roundId", round._id).eq("status", "accepted"),
      )
      .take(50);
    const people = [round.hostId, ...members.map((m) => m.userId)];
    for (const userId of people) atEvent(userId, round.eventId, "round");
    // "Gerne wieder?" on the morning card (convex/crew.ts): the round goes a day later, so who was in it is kept.
    if (people.length > 1) await noteMates(ctx, people, round.eventId, day);
  }

  // A reminder belongs to a device: it speaks for the accounts signed in on it. `target` is '/e/<id>' or '/p/<id>'.
  for (const r of reminders) {
    const [, kind, id] = r.target.split("/");
    const placeId =
      kind === "p" && r.after >= from && r.after < to
        ? ctx.db.normalizeId("places", id)
        : null;
    if (!placeId && !(kind === "e" && events.has(id))) continue;
    const devices = await ctx.db
      .query("pushTokens")
      .withIndex("by_token", (q) => q.eq("token", r.pushToken))
      .take(5);
    for (const { userId } of devices) {
      if (placeId) await atPlace(userId, placeId, "home");
      else atEvent(userId, id, "home");
    }
  }

  for (const seen of dedupe(found, (s) => `${s.userId}|${thingKey(s)}`))
    await note(ctx, seen);
  if (
    [tonight, redemptions, plans, rounds, reminders].some(
      (rows) => rows.length === CAP,
    )
  )
    console.warn(
      "visits: a source hit CAP, some people are not asked (see the shortcut note)",
    );
}

/** One push per person: about the thing we are surest of. Nobody known to be under 16 (docs/tech/AGE.md rule 8); their card still shows. */
async function ask(
  ctx: MutationCtx,
  city: Doc<"cities">,
  day: string,
  now: number,
) {
  // shortcut: reads the night's visits of every city; give visits a city once several cities share a push hour.
  const rows = await ctx.db
    .query("visits")
    .withIndex("by_day", (q) => q.eq("day", day))
    .take(CAP);
  const here = [];
  // Many rows are about the same event: look each thing up once.
  const known = new Map<string, ReturnType<typeof about>>();
  for (const row of rows) {
    if (row.rating || !pushes(row.hint)) continue;
    const key = thingKey(row);
    if (!known.has(key)) known.set(key, about(ctx, row));
    const at = await known.get(key)!;
    if (at?.doc.cityId === city._id)
      here.push({ userId: row.userId, hint: row.hint, name: at.name });
  }
  // One scheduled push per thing, not per person.
  const told = new Map<string, Id<"users">[]>();
  for (const { userId, name } of dedupe(here, (r) => r.userId)) {
    const user = await ctx.db.get(userId);
    if (!user || pushTooYoung(user, now)) continue;
    const list = told.get(name);
    if (list) list.push(userId);
    else told.set(name, [userId]);
  }
  for (const [name, userIds] of told)
    await pushTo(ctx, userIds, "visit.ask", { name }, "/plans");
}

/**
 * Hourly (convex/crons.ts); acts per city at 05:00 and 11:00 local time, so the question comes in the late morning
 * everywhere. Each due city runs in its own transaction (`cityMorning`).
 */
export const morning = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    for (const city of await ctx.db.query("cities").collect()) {
      if (COLLECT_HOURS.includes(wallClock(now, city.timezone).h))
        await ctx.scheduler.runAfter(0, internal.visits.cityMorning, {
          cityId: city._id,
          now,
        });
    }
  },
});

export const cityMorning = internalMutation({
  args: { cityId: v.id("cities"), now: v.number() },
  handler: async (ctx, { cityId, now }) => {
    const city = await ctx.db.get(cityId);
    if (!city) return;
    const hour = wallClock(now, city.timezone).h;
    const day = jobNight(now, city.timezone);
    await collect(ctx, city, day);
    // Saved events: lists have no index by item, so they are walked in pages, each its own transaction.
    await ctx.scheduler.runAfter(0, internal.visits.collectLists, {
      cityId,
      day,
      ask: hour === PUSH_HOUR,
      now,
    });
  },
});

/**
 * One page of saved lists for `collect`; the last page asks (`ask`), so the push knows every saved event. A saved
 * place names no night, so only saved events count.
 */
export const collectLists = internalMutation({
  args: {
    cityId: v.id("cities"),
    day: v.string(),
    ask: v.boolean(),
    now: v.number(),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const city = await ctx.db.get(args.cityId);
    if (!city) return;
    const { events } = await tonightOf(ctx, city, args.day);
    const { page, isDone, continueCursor } = await ctx.db
      .query("lists")
      .paginate({ cursor: args.cursor ?? null, numItems: LIST_PAGE });
    const found: Seen[] = [];
    for (const list of page)
      for (const item of list.items) {
        const e = item.kind === "event" ? events.get(item.id) : undefined;
        if (e)
          found.push({
            userId: list.ownerId,
            eventId: e._id,
            placeId: e.placeId,
            seriesId: e.seriesId,
            day: args.day,
            hint: "saved",
          });
      }
    for (const seen of dedupe(found, (s) => `${s.userId}|${thingKey(s)}`))
      await note(ctx, seen);
    if (!isDone)
      await ctx.scheduler.runAfter(0, internal.visits.collectLists, {
        ...args,
        cursor: continueCursor,
      });
    // Once per city and night, also when the job is run by hand in that hour.
    else if (
      args.ask &&
      (await tryHit(ctx, `asked:${city._id}:${args.day}`, 1, DAY))
    )
      await ask(ctx, city, args.day, args.now);
  },
});

const REMOVE_PAGE = 500;

/** Account deletion: where someone was goes with them. Past one page, the rest goes in scheduled pages. */
export async function removeUserVisits(ctx: MutationCtx, userId: Id<"users">) {
  const mine = await ctx.db
    .query("visits")
    .withIndex("by_user_day", (q) => q.eq("userId", userId))
    .take(REMOVE_PAGE);
  await Promise.all(mine.map((row) => ctx.db.delete(row._id)));
  if (mine.length === REMOVE_PAGE)
    await ctx.scheduler.runAfter(0, internal.visits.removeRest, { userId });
}

export const removeRest = internalMutation({
  args: { userId: v.id("users") },
  handler: (ctx, { userId }) => removeUserVisits(ctx, userId),
});

/** Daily (convex/crons.ts): visits go after 3 years, like redemptions (GDPR minimisation). */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("visits")
      .withIndex("by_creation_time", (q) =>
        q.lt("_creationTime", Date.now() - 3 * 365 * DAY),
      )
      .take(200);
    await Promise.all(old.map((row) => ctx.db.delete(row._id)));
    if (old.length === 200)
      await ctx.scheduler.runAfter(0, internal.visits.cleanup, {});
  },
});
