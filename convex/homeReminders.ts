// Night reminder for "Wie komm ich heim?" (docs/tech/TRANSIT.md "Night reminder (server)"). Opt-in per event/place page,
// also for guests: a reminder belongs to the device's push token, which authorises every call. Re-checks run on
// the scheduler (lib/reminder.ts has the schedule, the change rules and the copy); positions are never logged.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { ActionCtx, MutationCtx } from './_generated/server';
import { action, internalAction, internalMutation, internalQuery, mutation, query } from './_generated/server';
import {
  cleanupAt,
  decide,
  dueAtStart,
  goCopy,
  lastOf,
  liveActivityPayload,
  MOVED_BATCH,
  MOVED_SPREAD_MS,
  movedTimes,
  nextStep,
  STEPS,
  toHeimwegState,
  type HeimwegState,
  type Step,
} from './lib/reminder';
import { langOf } from './lib/notify';
import { isPushToken, pushSend } from './lib/send';
import { paginationOptsValidator } from 'convex/server';
import { DAY, endOf, HOUR, MIN } from './lib/time';
import { inArea, nightEnd, toHome, type HomeAnswer, type LatLng } from './lib/transit';
import { allowed, homeAnswer, TZ, wayAnswer } from './transit';

const MAX_PER_DEVICE = 3;
// Far enough for an event in the next two weeks; every reminder keeps rows and jobs until its night is over.
const MAX_AHEAD = 14 * DAY;

const latLng = v.object({ lat: v.number(), lng: v.number() });
const stepV = v.union(...STEPS.map((s) => v.literal(s)));
const round3 = (x: number) => Math.round(x * 1000) / 1000; // ~100 m (TRANSIT.md "Privacy")
/** What the app sends for a reminder: `start` takes it, `create` stores it. */
const reminderFields = {
  from: latLng,
  home: latLng,
  after: v.number(),
  // The moment to leave from ("Zum Ende": the event's end; or a picked time): the reminder is for the first connection
  // at or after it. Unset (older builds): the night's last connection after `after`.
  at: v.optional(v.number()),
  title: v.string(),
  target: v.string(),
  pushToken: v.string(),
  platform: v.union(v.literal('ios'), v.literal('android')),
};

// --- Public API ---

/** Turn the reminder on. Returns the answer it starts from (same as transit.home). Replaces this device's reminder for the same page. */
export const start = action({
  args: { ...reminderFields, guestToken: v.optional(v.string()) },
  handler: async (ctx, a): Promise<{ id: Id<'homeReminders'>; answer: HomeAnswer }> => {
    const now = Date.now();
    const title = a.title.trim();
    if (!inArea(a.from) || !inArea(a.home)) throw new ConvexError('outside the area');
    const timeOk = (t: number) => Number.isFinite(t) && t >= now - 12 * HOUR && t <= now + MAX_AHEAD;
    if (!timeOk(a.after) || (a.at !== undefined && !timeOk(a.at))) throw new ConvexError('bad time');
    if (!title || title.length > 120) throw new ConvexError('bad title');
    if (!/^\/(e|p)\/[A-Za-z0-9_-]+$/.test(a.target)) throw new ConvexError('bad target');
    if (!isPushToken(a.pushToken)) throw new ConvexError('bad token');
    // Push tokens are made up as easily as ids: the cap per device (MAX_PER_DEVICE) needs a cap per caller behind it.
    if (!(await allowed(ctx, 'homeReminder', a.guestToken, 20, 300, DAY))) throw new ConvexError('rate limited');
    const home = { lat: round3(a.home.lat), lng: round3(a.home.lng) };
    // From the rounded home, so the start and every re-check ask the same question.
    const answer = await ask({ from: a.from, home, after: a.after, at: a.at });
    // guestToken is only for the rate limit: `create` stores the rest and rejects extra fields.
    const { guestToken: _, ...rest } = a;
    const id: Id<'homeReminders'> = await ctx.runMutation(internal.homeReminders.create, { ...rest, title, home, answer });
    return { id, answer };
  },
});

/** Turn it off: deletes the reminder (and with it the stored home). */
export const stop = mutation({
  args: { id: v.id('homeReminders'), pushToken: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, pushToken }) => {
    const r = await ctx.db.get(id);
    if (r && r.pushToken === pushToken) await remove(ctx, r);
    return null;
  },
});

/** iOS: the started Live Activity's APNs push token (hex), so re-checks can update it. */
export const attachLiveActivity = mutation({
  args: { id: v.id('homeReminders'), pushToken: v.string(), activityToken: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, pushToken, activityToken }) => {
    if (!/^[0-9a-fA-F]{16,512}$/.test(activityToken)) throw new ConvexError('bad activity token');
    const r = await ctx.db.get(id);
    if (r && r.pushToken === pushToken) await ctx.db.patch(id, { activityToken });
    return null;
  },
});

/** The reminder's newest answer, reactive. `live` = it used live data. Null when stopped, expired or not this device's. */
export const get = query({
  args: { id: v.id('homeReminders'), pushToken: v.string() },
  // `at`: the moment it is for now (it follows a moved event); unset on older builds' reminders.
  handler: async (ctx, { id, pushToken }): Promise<{ answer: HomeAnswer; checkedAt: number; live: boolean; at?: number } | null> => {
    const r = await ctx.db.get(id);
    if (!r || r.pushToken !== pushToken) return null;
    return { answer: r.answer, checkedAt: r.checkedAt, live: toHeimwegState(r.answer, false)?.live ?? false, at: r.at };
  },
});

// --- Storage and scheduling ---

/** The reminder's question, the same at the start and at every re-check. */
const ask = async (r: { from: LatLng; home: LatLng; after: number; at?: number }): Promise<HomeAnswer> =>
  r.at === undefined ? homeAnswer(r.from, r.home, r.after) : toHome(await wayAnswer(r.from, r.home, r.at));

async function remove(ctx: MutationCtx, r: Doc<'homeReminders'>, keepCleanup = false) {
  if (r.jobId) await ctx.scheduler.cancel(r.jobId);
  if (r.cleanupJobId && !keepCleanup) await ctx.scheduler.cancel(r.cleanupJobId);
  await ctx.db.delete(r._id);
}

/** Schedules the next step (if any) and marks the overdue ones it skips as done. */
async function scheduleNext(ctx: MutationCtx, id: Id<'homeReminders'>, answer: HomeAnswer, after: number, done: Step[]) {
  const next = nextStep(answer, after, TZ, Date.now(), done);
  const jobId = next ? await ctx.scheduler.runAt(next.at, internal.homeReminders.check, { id, step: next.step }) : undefined;
  await ctx.db.patch(id, { done: [...done, ...(next?.skip ?? [])], jobId });
}

export const create = internalMutation({
  args: { ...reminderFields, answer: v.any() }, // answer: HomeAnswer from homeAnswer(), validated by the schema on insert
  handler: async (ctx, a) => {
    const [mine, device] = await Promise.all([
      ctx.db
        .query('homeReminders')
        .withIndex('by_token', (q) => q.eq('pushToken', a.pushToken))
        .take(20),
      ctx.db
        .query('pushTokens')
        .withIndex('by_token', (q) => q.eq('token', a.pushToken))
        .first(),
    ]);
    // Same page again replaces; beyond 3 per device the oldest goes.
    const keep = [];
    for (const r of mine) if (r.target === a.target) await remove(ctx, r); else keep.push(r);
    for (const r of keep.slice(0, Math.max(0, keep.length - (MAX_PER_DEVICE - 1)))) await remove(ctx, r);
    const now = Date.now();
    const answer = a.answer as HomeAnswer;
    const id = await ctx.db.insert('homeReminders', {
      ...a,
      answer,
      userId: device?.userId, // the device's account, for "Heute was los" (convex/hype.ts)
      checkedAt: now,
      done: [],
      reminded: false,
      changed: false,
    });
    const cleanupJobId = await ctx.scheduler.runAt(cleanupAt(a.after, nightEnd(a.after, TZ)), internal.homeReminders.expire, { id });
    await ctx.db.patch(id, { cleanupJobId });
    await scheduleNext(ctx, id, answer, a.after, dueAtStart(answer, a.after, TZ, now));
    return id;
  },
});

export const load = internalQuery({
  args: { id: v.id('homeReminders') },
  // `lang`: the language of the account the reminder was set with; a guest's device reads German.
  handler: async (ctx, { id }) => {
    const r = await ctx.db.get(id);
    return r && { ...r, lang: langOf(r.userId && (await ctx.db.get(r.userId))?.lang) };
  },
});

export const saved = internalMutation({
  // `skip`: steps this one made pointless (`go`, when its push already said "Jetzt los").
  args: { id: v.id('homeReminders'), step: stepV, answer: v.any(), checked: v.boolean(), reminded: v.boolean(), changed: v.boolean(), was: v.optional(v.number()), skip: v.optional(v.array(stepV)) },
  handler: async (ctx, { id, step, answer, checked, reminded, changed, was, skip }) => {
    const r = await ctx.db.get(id);
    if (!r) return;
    await ctx.db.patch(id, { answer, reminded, changed, ...(was !== undefined ? { was } : {}), ...(checked ? { checkedAt: Date.now() } : {}) });
    await scheduleNext(ctx, id, answer as HomeAnswer, r.after, [...(r.done as Step[]), step, ...(skip ?? [])]);
  },
});

/** After a backup was put back (convex/restore.ts): its planned runs are gone. Over by now: it goes, else it is planned again. */
export const rearm = internalMutation({
  args: { id: v.id('homeReminders') },
  handler: async (ctx, { id }) => {
    const r = await ctx.db.get(id);
    if (!r) return;
    const over = cleanupAt(r.after, nightEnd(r.after, TZ));
    if (over <= Date.now()) return void (await ctx.db.delete(id));
    await ctx.db.patch(id, { cleanupJobId: await ctx.scheduler.runAt(over, internal.homeReminders.expire, { id }) });
    await scheduleNext(ctx, id, r.answer, r.after, r.done as Step[]);
  },
});

/** The night is over: nothing is kept (TRANSIT.md). */
export const expire = internalMutation({
  args: { id: v.id('homeReminders') },
  handler: async (ctx, { id }) => {
    const r = await ctx.db.get(id);
    if (r) await remove(ctx, r, true);
  },
});

export const drop = internalMutation({
  args: { id: v.id('homeReminders') },
  handler: async (ctx, { id }) => {
    const r = await ctx.db.get(id);
    if (r) await remove(ctx, r);
  },
});

export const forgetActivity = internalMutation({
  args: { id: v.id('homeReminders') },
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.patch(id, { activityToken: undefined });
  },
});

/**
 * The event these reminders are for was written (convex/changes.ts `eventChanged`, with the row as it was before).
 * Cancelled, or another time or place: its reminders follow, in `follow`. Here only one job is scheduled and no
 * reminder is read, so the venue's edit never waits for them or fails over them.
 */
export async function eventReminders(ctx: MutationCtx, before: Doc<'events'>, after: Doc<'events'>) {
  const placeChanged = after.placeId !== before.placeId;
  if (after.status !== 'cancelled' && after.startsAt === before.startsAt && endOf(after) === endOf(before) && !placeChanged) return;
  await ctx.scheduler.runAfter(0, internal.homeReminders.follow, {
    eventId: after._id,
    shift: after.startsAt - before.startsAt,
    placeChanged,
    done: 0,
    paginationOpts: { numItems: MOVED_BATCH, cursor: null },
  });
}

/**
 * An event's reminders follow it, a batch per run until all are done (`done`: how many so far). Reads the event as it
 * is now. Cancelled: they go, and their live surfaces end. Another time or place: "Zum Ende" moves to the new end, a
 * picked time by as much as the start moved (`shift`), `from` to the new place; the schedule starts over and a
 * re-check (`moved`) pushes only what changed. The re-checks are spread out, so the planner is never asked by all at once.
 */
export const follow = internalMutation({
  args: { eventId: v.id('events'), shift: v.number(), placeChanged: v.boolean(), done: v.number(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { eventId, shift, placeChanged, done, paginationOpts }) => {
    const e = await ctx.db.get(eventId);
    if (!e) return;
    const { page, isDone, continueCursor } = await ctx.db
      .query('homeReminders')
      .withIndex('by_target', (q) => q.eq('target', `/e/${eventId}`))
      .paginate(paginationOpts);
    const end = endOf(e);
    const place = e.status !== 'cancelled' && placeChanged && e.placeId ? await ctx.db.get(e.placeId) : null;
    for (const [i, r] of page.entries()) {
      if (e.status === 'cancelled') {
        await remove(ctx, r);
        await ctx.scheduler.runAfter(0, internal.homeReminders.endLive, {
          pushToken: r.pushToken,
          platform: r.platform,
          activityToken: r.activityToken,
          state: toHeimwegState(r.answer, r.changed, r.was),
        });
        continue;
      }
      if (r.jobId) await ctx.scheduler.cancel(r.jobId);
      if (r.cleanupJobId) await ctx.scheduler.cancel(r.cleanupJobId);
      await ctx.db.patch(r._id, {
        ...movedTimes(r, end, shift),
        ...(place ? { from: { lat: place.lat, lng: place.lng } } : {}),
        // The schedule starts over from the new answer; the "time to go" push may come again for the new time.
        done: [],
        reminded: false,
        jobId: await ctx.scheduler.runAfter((done + i) * MOVED_SPREAD_MS, internal.homeReminders.check, { id: r._id, step: 'moved' }),
        cleanupJobId: await ctx.scheduler.runAt(cleanupAt(end, nightEnd(end, TZ)), internal.homeReminders.expire, { id: r._id }),
      });
    }
    if (!isDone) {
      await ctx.scheduler.runAfter(0, internal.homeReminders.follow, {
        eventId,
        shift,
        placeChanged,
        done: done + page.length,
        paginationOpts: { numItems: MOVED_BATCH, cursor: continueCursor },
      });
    }
  },
});

/** A deleted reminder's live surface ends: nobody counts down to a cancelled evening. */
export const endLive = internalAction({
  args: { pushToken: v.string(), platform: v.union(v.literal('ios'), v.literal('android')), activityToken: v.optional(v.string()), state: v.any() },
  handler: async (ctx, a): Promise<void> => {
    if (a.platform === 'android') await pushSend(ctx, [{ to: a.pushToken, data: { type: 'heimweg', end: true }, priority: 'high' }]);
    else if (a.activityToken && a.state) {
      const now = Date.now();
      await ctx.runAction(internal.apns.liveActivity, { activityToken: a.activityToken, payload: liveActivityPayload(a.state as HeimwegState, 'end', now, now) });
    }
  },
});

// --- Re-check and delivery ---

/** A tapped push lands on the page's "Wie komm ich heim?" (`heim`: src/screens/home brings itself into view). */
const pageUrl = (r: Doc<'homeReminders'>) => `${r.target}?heim=1`;

/** One scheduled step: re-check with MOTIS (live data on the night), save, then push only what changed. */
export const check = internalAction({
  args: { id: v.id('homeReminders'), step: stepV },
  handler: async (ctx, { id, step }): Promise<void> => {
    const r = await ctx.runQuery(internal.homeReminders.load, { id });
    if (!r) return;
    const now = Date.now();
    if (step === 'end') {
      await ctx.runMutation(internal.homeReminders.saved, { id, step, answer: r.answer, checked: false, reminded: r.reminded, changed: r.changed });
      const state = toHeimwegState(r.answer, r.changed, r.was);
      // The Live Activity stays on the lock screen a little after the departure, then goes.
      if (state) await liveIos(ctx, r, state, 'end', (lastOf(r.answer)?.departs ?? now) + 15 * MIN);
      return;
    }
    if (step === 'go') {
      await ctx.runMutation(internal.homeReminders.saved, { id, step, answer: r.answer, checked: false, reminded: r.reminded, changed: r.changed });
      const copy = goCopy(r.answer, TZ, now, r.lang);
      const state = toHeimwegState(r.answer, r.changed, r.was);
      if (!copy || !state) return;
      // "Jetzt los" only where no live surface says it. iOS: no Live Activity is attached. Android: the phone knows
      // whether its notification is up (it may have been swiped away), so the copy rides along and the app decides.
      const message =
        r.platform === 'android'
          ? { to: r.pushToken, data: { type: 'heimweg', state, target: r.target, go: copy }, priority: 'high' }
          : r.activityToken
            ? null
            : { to: r.pushToken, title: copy.title, body: copy.body, data: { url: pageUrl(r) }, sound: 'default', priority: 'high' };
      if (message && (await pushSend(ctx, [message])).length) await ctx.runMutation(internal.homeReminders.drop, { id });
      return;
    }
    const next = await ask(r);
    const d = decide({ step, prev: r.answer, next, reminded: r.reminded, now, tz: TZ, lang: r.lang });
    const changed = r.changed || d.change !== 'none';
    // The departure the surface showed before this change, for the struck time next to the new one.
    const was = d.change === 'none' ? r.was : lastOf(r.answer)?.departs;
    await ctx.runMutation(internal.homeReminders.saved, {
      id,
      step,
      answer: d.answer,
      checked: next.kind !== 'unknown',
      reminded: d.reminded,
      changed,
      ...(was !== undefined ? { was } : {}),
      ...(d.go ? { skip: ['go' as const] } : {}),
    });
    const state = d.live ? toHeimwegState(d.answer, changed, was) : null;
    const messages: ({ to: string } & Record<string, unknown>)[] = [];
    if (d.push) messages.push({ to: r.pushToken, title: d.push.title, body: d.push.body, data: { url: pageUrl(r) }, sound: 'default', priority: 'high' });
    // Android: a data-only message the app turns into its ongoing "Heimweg" notification (`target`: which reminder,
    // so the app can start the notification from it, src/live/heimweg.android.ts).
    if (state && r.platform === 'android') messages.push({ to: r.pushToken, data: { type: 'heimweg', state, target: r.target }, priority: 'high' });
    // The device is gone (DeviceNotRegistered): the reminder goes with it.
    if ((await pushSend(ctx, messages)).length) {
      await ctx.runMutation(internal.homeReminders.drop, { id });
      return;
    }
    if (state) await liveIos(ctx, r, state, 'update');
  },
});

async function liveIos(ctx: ActionCtx, r: Doc<'homeReminders'>, state: HeimwegState, event: 'update' | 'end', dismissal?: number) {
  if (r.platform !== 'ios' || !r.activityToken) return;
  const res = await ctx.runAction(internal.apns.liveActivity, {
    activityToken: r.activityToken,
    payload: liveActivityPayload(state, event, Date.now(), dismissal),
  });
  if (res === 'gone') await ctx.runMutation(internal.homeReminders.forgetActivity, { id: r._id });
}
