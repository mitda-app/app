// Activity list, push tokens and delivery (docs/tech/MANAGE.md "Notifications"). Rows are written by convex/lib/notify.ts.
import { ConvexError, v } from 'convex/values';

import { components, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import type { ActionCtx, QueryCtx } from './_generated/server';
import { internalAction, internalMutation, internalQuery, mutation, query } from './_generated/server';
import { authUserId, requireUser } from './lib/access';
import { env } from './lib/env';
import { render } from './lib/mail';
import { copyOf } from './lib/notify';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK = 100; // Expo's limit per request

// --- Push tokens ---

/** Call after the OS permission was granted and on every app start (tokens rotate). */
export const registerPushToken = mutation({
  args: { token: v.string(), platform: v.union(v.literal('ios'), v.literal('android')) },
  returns: v.null(),
  handler: async (ctx, { token, platform }) => {
    const user = await requireUser(ctx);
    if (!/^Expo(nent)?PushToken\[[^\]]{1,200}\]$/.test(token)) throw new ConvexError('bad token');
    const row = await ctx.db
      .query('pushTokens')
      .withIndex('by_token', (q) => q.eq('token', token))
      .first();
    // One device, one user: a token that belonged to someone else moves to whoever is signed in now.
    if (row) await ctx.db.patch(row._id, { userId: user._id, platform });
    else await ctx.db.insert('pushTokens', { userId: user._id, token, platform });
    // At most 10 devices per user (also keeps account deletion complete): the oldest go.
    const mine = await ctx.db
      .query('pushTokens')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .order('desc')
      .take(50);
    for (const old of mine.slice(10)) await ctx.db.delete(old._id);
    return null;
  },
});

/** Call before signing out. Only the token's own user can remove it. */
export const removePushToken = mutation({
  args: { token: v.string() },
  returns: v.null(),
  handler: async (ctx, { token }) => {
    const userId = await authUserId(ctx);
    const row = await ctx.db
      .query('pushTokens')
      .withIndex('by_token', (q) => q.eq('token', token))
      .first();
    if (row && row.userId === userId) await ctx.db.delete(row._id);
    return null;
  },
});

// --- Activity list ---

/** The caller's 50 newest notifications, newest first; optionally only those of one venue. */
export const mine = query({
  args: { organizerId: v.optional(v.id('organizers')) },
  handler: async (ctx, { organizerId }) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    const all = ctx.db
      .query('notifications')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .order('desc');
    const rows = await (organizerId ? all.filter((q) => q.eq(q.field('organizerId'), organizerId)) : all).take(50);
    return rows.map(({ _id, _creationTime, kind, target, targetKind, title, detail, organizerId, readAt }) => ({
      _id,
      _creationTime,
      kind,
      target,
      targetKind,
      title,
      detail,
      organizerId,
      readAt,
    }));
  },
});

const UNREAD_CAP = 100;

/** Unread notifications of the caller, capped at 100 (show "99+" beyond that). 0 when signed out. */
export const unreadCount = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    if (!userId) return 0;
    return (await unread(ctx, userId, UNREAD_CAP)).length;
  },
});

function unread(ctx: QueryCtx, userId: Id<'users'>, limit: number) {
  return ctx.db
    .query('notifications')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .filter((q) => q.eq(q.field('readAt'), undefined))
    .take(limit);
}

/** Marks the given notifications read, or all of the caller's when `ids` is omitted. Foreign ids are ignored. */
export const markRead = mutation({
  args: { ids: v.optional(v.array(v.id('notifications'))) },
  returns: v.null(),
  handler: async (ctx, { ids }) => {
    const user = await requireUser(ctx);
    const rows = ids
      ? await Promise.all(ids.slice(0, 200).map((id) => ctx.db.get(id)))
      : await unread(ctx, user._id, 500); // shortcut: one pass of 500; loop if anyone ever has more unread
    const now = Date.now();
    for (const n of rows) if (n && n.userId === user._id && !n.readAt) await ctx.db.patch(n._id, { readAt: now });
    return null;
  },
});

// --- Delivery ---

async function tokensOf(ctx: QueryCtx, userId: Id<'users'>) {
  const rows = await ctx.db
    .query('pushTokens')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(20);
  return rows.map((r) => r.token);
}

export const load = internalQuery({
  args: { notificationId: v.id('notifications') },
  handler: async (ctx, { notificationId }) => {
    const n = await ctx.db.get(notificationId);
    if (!n) return null;
    return {
      ...copyOf(n, 'de'),
      url: n.organizerId ? `/manage/${n.organizerId}` : '/manage',
      tokens: await tokensOf(ctx, n.userId),
      // Only magic-link users have a readable address; Apple and Google identities keep none, so they get push only.
      email: await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId: n.userId }),
    };
  },
});

export const tokensOfUsers = internalQuery({
  args: { userIds: v.array(v.id('users')) },
  handler: async (ctx, { userIds }) => (await Promise.all(userIds.map((id) => tokensOf(ctx, id)))).flat(),
});

/** Readable addresses only (magic-link users): Apple and Google identities keep none. */
export const emailsOfUsers = internalQuery({
  args: { userIds: v.array(v.id('users')) },
  handler: async (ctx, { userIds }) =>
    (await Promise.all(userIds.map((userId) => ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId })))).filter((e): e is string => !!e),
});

export const dropTokens = internalMutation({
  args: { tokens: v.array(v.string()) },
  handler: async (ctx, { tokens }) => {
    for (const token of tokens) {
      const row = await ctx.db
        .query('pushTokens')
        .withIndex('by_token', (q) => q.eq('token', token))
        .first();
      if (row) await ctx.db.delete(row._id);
    }
  },
});

type Ticket = { status: string; message?: string; details?: { error?: string } };

/** Never throws. shortcut: no retry and no receipt polling; add both when a missed push starts to matter. */
async function sendPush(ctx: ActionCtx, tokens: string[], title: string, body: string, url: string) {
  for (let i = 0; i < tokens.length; i += CHUNK) {
    const chunk = tokens.slice(i, i + CHUNK);
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chunk.map((to) => ({ to, title, body, data: { url } }))),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        console.error(`Expo push failed (${res.status}): ${await res.text()}`);
        continue;
      }
      const { data } = (await res.json()) as { data?: Ticket[] }; // tickets come back in request order
      const dead = chunk.filter((_, j) => data?.[j]?.details?.error === 'DeviceNotRegistered');
      const failed = data?.filter((t) => t.status !== 'ok' && t.details?.error !== 'DeviceNotRegistered') ?? [];
      if (failed.length) console.error(`Expo push: ${failed.length} tickets failed, first: ${failed[0].message}`);
      if (dead.length) await ctx.runMutation(internal.notify.dropTokens, { tokens: dead });
    } catch (e) {
      console.error('Expo push failed', e);
    }
  }
}

/** Scheduled by notifyUser for each new row: one push per device and, if the user has an address, one email. */
export const deliver = internalAction({
  args: { notificationId: v.id('notifications') },
  handler: async (ctx, { notificationId }): Promise<void> => {
    try {
      const n = await ctx.runQuery(internal.notify.load, { notificationId });
      if (!n) return;
      await sendPush(ctx, n.tokens, n.title, n.body, n.url);
      if (!n.email || !env.RESEND_API_KEY) return;
      await ctx.scheduler.runAfter(0, internal.email.deliver, {
        apiKey: env.RESEND_API_KEY,
        from: env.AUTH_EMAIL_FROM,
        to: [n.email],
        subject: n.title,
        ...render({
          preheader: n.body,
          title: /[.!?]$/.test(n.title) ? n.title : `${n.title}.`,
          lines: [n.body],
          cta: { label: 'Zum Dashboard ›', url: `${env.SITE_URL}${n.url}` },
          footer: 'Du bekommst diese Mail, weil du ein Place bei mitda verwaltest.',
        }),
        attempt: 0,
        maxAttempts: 3,
        backoffMs: 2000,
      });
    } catch (e) {
      console.error('notify.deliver failed', e);
    }
  },
});

/**
 * One push text to many users (Wochenend-Drop). Picking the audience is the caller's job: opt-in, and no marketing
 * push to users known to be under 16, no alcohol in the text unless all are 18+ (docs/tech/AGE.md rule 8).
 */
export const pushToUsers = internalAction({
  // `mail`: also one email (its button and extra copy) to each user with an address (a plan's result: the web vote page promises it, and web has no push).
  args: { userIds: v.array(v.id('users')), title: v.string(), body: v.string(), url: v.string(), mail: v.optional(v.object({ title: v.string(), lines: v.array(v.string()), cta: v.string(), after: v.array(v.string()), footer: v.string() })) },
  handler: async (ctx, { userIds, title, body, url, mail }): Promise<void> => {
    for (let i = 0; i < userIds.length; i += CHUNK) {
      try {
        const chunk = userIds.slice(i, i + CHUNK);
        const tokens = await ctx.runQuery(internal.notify.tokensOfUsers, { userIds: chunk });
        await sendPush(ctx, tokens, title, body, url);
        if (!mail || !env.RESEND_API_KEY) continue;
        for (const to of await ctx.runQuery(internal.notify.emailsOfUsers, { userIds: chunk })) {
          await ctx.scheduler.runAfter(0, internal.email.deliver, {
            apiKey: env.RESEND_API_KEY,
            from: env.AUTH_EMAIL_FROM,
            to: [to],
            subject: title,
            ...render({ preheader: body, title: mail.title, lines: mail.lines, cta: { label: mail.cta, url: `${env.SITE_URL}${url}` }, after: mail.after, footer: mail.footer }),
            attempt: 0,
            maxAttempts: 3,
            backoffMs: 2000,
          });
        }
      } catch (e) {
        console.error('notify.pushToUsers failed', e);
      }
    }
  },
});
