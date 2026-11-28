// Night reminder for "Wie komm ich heim?" (docs/tech/TRANSIT.md "Night reminder (server)"). Opt-in per event/place page,
// also for guests: a reminder belongs to the device's Expo push token, which authorises every call. Re-checks run on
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
  lastOf,
  liveActivityPayload,
  nextStep,
  STEPS,
  toHeimwegState,
  type HeimwegState,
  type Step,
} from './lib/reminder';
import { inArea, nightEnd, type HomeAnswer } from './lib/transit';
import { allowed, homeAnswer, TZ } from './transit';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK = 100; // Expo's limit per request
const MAX_PER_DEVICE = 3;
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
// Far enough for an event in the next two weeks; every reminder keeps rows and jobs until its night is over.
const MAX_AHEAD = 14 * DAY;

const latLng = v.object({ lat: v.number(), lng: v.number() });
const stepV = v.union(...STEPS.map((s) => v.literal(s)));
const round3 = (x: number) => Math.round(x * 1000) / 1000; // ~100 m (TRANSIT.md "Privacy")

// --- Public API ---

/** Turn the reminder on. Returns the answer it starts from (same as transit.home). Replaces this device's reminder for the same page. */
export const start = action({
  args: {
    from: latLng,
    home: latLng,
    after: v.number(),
    title: v.string(),
    target: v.string(),
    pushToken: v.string(),
    platform: v.union(v.literal('ios'), v.literal('android')),
    guestToken: v.optional(v.string()),
  },
  handler: async (ctx, a): Promise<{ id: Id<'homeReminders'>; answer: HomeAnswer }> => {
    const now = Date.now();
    const title = a.title.trim();
    if (!inArea(a.from) || !inArea(a.home)) throw new ConvexError('outside the area');
    if (!Number.isFinite(a.after) || a.after < now - 12 * 60 * MIN || a.after > now + MAX_AHEAD) throw new ConvexError('bad time');
    if (!title || title.length > 120) throw new ConvexError('bad title');
    if (!/^\/(e|p)\/[A-Za-z0-9_-]+$/.test(a.target)) throw new ConvexError('bad target');
    if (!/^Expo(nent)?PushToken\[[^\]]{1,200}\]$/.test(a.pushToken)) throw new ConvexError('bad token');
    // Push tokens are made up as easily as ids: the cap per device (MAX_PER_DEVICE) needs a cap per caller behind it.
    if (!(await allowed(ctx, 'homeReminder', a.guestToken, 20, 300, DAY))) throw new ConvexError('rate limited');
    const home = { lat: round3(a.home.lat), lng: round3(a.home.lng) };
    // From the rounded home, so the start and every re-check ask the same question.
    const answer = await homeAnswer(a.from, home, a.after);
    const id: Id<'homeReminders'> = await ctx.runMutation(internal.homeReminders.create, { ...a, title, home, answer });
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
  handler: async (ctx, { id, pushToken }): Promise<{ answer: HomeAnswer; checkedAt: number; live: boolean } | null> => {
    const r = await ctx.db.get(id);
    if (!r || r.pushToken !== pushToken) return null;
    return { answer: r.answer, checkedAt: r.checkedAt, live: toHeimwegState(r.answer, false)?.live ?? false };
  },
});

// --- Storage and scheduling ---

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
  args: {
    from: latLng,
    home: latLng,
    after: v.number(),
    title: v.string(),
    target: v.string(),
    pushToken: v.string(),
    platform: v.union(v.literal('ios'), v.literal('android')),
    answer: v.any(), // HomeAnswer from homeAnswer(), validated by the schema on insert
  },
  handler: async (ctx, a) => {
    const mine = await ctx.db
      .query('homeReminders')
      .withIndex('by_token', (q) => q.eq('pushToken', a.pushToken))
      .take(20);
    // Same page again replaces; beyond 3 per device the oldest goes.
    const keep = [];
    for (const r of mine) if (r.target === a.target) await remove(ctx, r); else keep.push(r);
    for (const r of keep.slice(0, Math.max(0, keep.length - (MAX_PER_DEVICE - 1)))) await remove(ctx, r);
    const now = Date.now();
    const answer = a.answer as HomeAnswer;
    const id = await ctx.db.insert('homeReminders', {
      ...a,
      answer,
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
  handler: (ctx, { id }) => ctx.db.get(id),
});

export const saved = internalMutation({
  args: { id: v.id('homeReminders'), step: stepV, answer: v.any(), checked: v.boolean(), reminded: v.boolean(), changed: v.boolean() },
  handler: async (ctx, { id, step, answer, checked, reminded, changed }) => {
    const r = await ctx.db.get(id);
    if (!r) return;
    await ctx.db.patch(id, { answer, reminded, changed, ...(checked ? { checkedAt: Date.now() } : {}) });
    await scheduleNext(ctx, id, answer as HomeAnswer, r.after, [...(r.done as Step[]), step]);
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

// --- Re-check and delivery ---

/** One scheduled step: re-check with MOTIS (live data on the night), save, then push only what changed. */
export const check = internalAction({
  args: { id: v.id('homeReminders'), step: stepV },
  handler: async (ctx, { id, step }): Promise<void> => {
    const r = await ctx.runQuery(internal.homeReminders.load, { id });
    if (!r) return;
    const now = Date.now();
    if (step === 'end') {
      await ctx.runMutation(internal.homeReminders.saved, { id, step, answer: r.answer, checked: false, reminded: r.reminded, changed: r.changed });
      const state = toHeimwegState(r.answer, r.changed);
      // The Live Activity stays on the lock screen a little after the departure, then goes.
      if (state) await liveIos(ctx, r, state, 'end', (lastOf(r.answer)?.departs ?? now) + 15 * MIN);
      return;
    }
    const next = await homeAnswer(r.from, r.home, r.after);
    const d = decide({ step, prev: r.answer, next, reminded: r.reminded, now, tz: TZ });
    const changed = r.changed || d.change !== 'none';
    await ctx.runMutation(internal.homeReminders.saved, {
      id,
      step,
      answer: d.answer,
      checked: next.kind !== 'unknown',
      reminded: d.reminded,
      changed,
    });
    const state = d.live ? toHeimwegState(d.answer, changed) : null;
    const messages: object[] = [];
    if (d.push) messages.push({ to: r.pushToken, title: d.push.title, body: d.push.body, data: { url: r.target }, sound: 'default', priority: 'high' });
    // Android: a data-only message the app turns into its ongoing "Heimweg" notification.
    if (state && r.platform === 'android') messages.push({ to: r.pushToken, data: { type: 'heimweg', state }, priority: 'high' });
    if (!(await sendExpo(messages))) {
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

type Ticket = { status: string; message?: string; details?: { error?: string } };

/** Sends via Expo. Never throws. False when the device is gone (DeviceNotRegistered): the caller deletes the reminder. */
async function sendExpo(messages: object[]) {
  let alive = true;
  for (let i = 0; i < messages.length; i += CHUNK) {
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages.slice(i, i + CHUNK)),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        console.error(`Expo push failed (${res.status}): ${await res.text()}`);
        continue;
      }
      const { data } = (await res.json()) as { data?: Ticket[] };
      if (data?.some((t) => t.details?.error === 'DeviceNotRegistered')) alive = false;
      const failed = data?.filter((t) => t.status !== 'ok' && t.details?.error !== 'DeviceNotRegistered') ?? [];
      if (failed.length) console.error(`Expo push: ${failed.length} tickets failed, first: ${failed[0].message}`);
    } catch (e) {
      console.error('Expo push failed', (e as Error).message);
    }
  }
  return alive;
}
