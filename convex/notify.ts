// Activity list, push tokens and delivery (docs/tech/MANAGE.md "Notifications"). Rows are written by convex/lib/notify.ts.
import { ConvexError, v } from 'convex/values';

import { components, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import type { ActionCtx, QueryCtx } from './_generated/server';
import { internalAction, internalMutation, internalQuery, mutation, query } from './_generated/server';
import { authUserId, requireUser } from './lib/access';
import { env } from './lib/env';
import { copyOf } from './lib/notify';
import { expoSend, isExpoToken, mailTo } from './lib/send';

const CHUNK = 100; // users per batch in pushToUsers

// --- Push tokens ---

/** Call after the OS permission was granted and on every app start (tokens rotate). */
export const registerPushToken = mutation({
  args: { token: v.string(), platform: v.union(v.literal('ios'), v.literal('android')) },
  returns: v.null(),
  handler: async (ctx, { token, platform }) => {
    const user = await requireUser(ctx);
    if (!isExpoToken(token)) throw new ConvexError('bad token');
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
    await Promise.all(mine.slice(10).map((old) => ctx.db.delete(old._id)));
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

// Rows from before `targetKind` was written: the id itself says its table (no read), so every row says which form opens it.
const TARGET_TABLES = [
  ['event', 'events'],
  ['deal', 'deals'],
  ['series', 'eventSeries'],
  ['place', 'places'],
  ['request', 'requests'],
] as const;
const kindOf = (ctx: QueryCtx, target: string) => TARGET_TABLES.find(([, table]) => ctx.db.normalizeId(table, target))?.[0];

/** The caller's 50 newest notifications, newest first; optionally only those of one venue. */
export const mine = query({
  args: { organizerId: v.optional(v.id('organizers')) },
  handler: async (ctx, { organizerId }) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    const rows = await (
      organizerId
        ? ctx.db.query('notifications').withIndex('by_user_organizer', (q) => q.eq('userId', userId).eq('organizerId', organizerId))
        : ctx.db.query('notifications').withIndex('by_user', (q) => q.eq('userId', userId))
    )
      .order('desc')
      .take(50);
    return rows.map(({ _id, _creationTime, kind, target, targetKind, title, detail, organizerId, readAt }) => ({
      _id,
      _creationTime,
      kind,
      target,
      targetKind: targetKind ?? (target ? kindOf(ctx, target) : undefined),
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
    .withIndex('by_user_read', (q) => q.eq('userId', userId).eq('readAt', undefined))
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
    await Promise.all(rows.map((n) => n && n.userId === user._id && !n.readAt && ctx.db.patch(n._id, { readAt: now })));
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

/** Where a notice's push and mail lead. Admin notices carry the venue as `organizerId` or as `target` (docs/tech/ADMIN.md). */
function urlOf(ctx: QueryCtx, n: { kind: string; organizerId?: Id<'organizers'>; target?: string }) {
  if (n.kind.startsWith('admin.')) {
    const venue = n.organizerId ?? (n.target ? ctx.db.normalizeId('organizers', n.target) : null);
    // A message opens its conversation (a venue's), or the desk of conversations (a requester's, a mail contact's).
    if (n.kind === 'admin.message') return venue ? `/manage/admin/thread?organizerId=${venue}` : '/manage/admin/talk';
    return venue ? `/manage/admin/organizer/${venue}` : '/manage/admin';
  }
  // Without a venue it is a requester's conversation: its request card is on the join page.
  if (n.kind === 'message.new') return n.organizerId ? `/manage/${n.organizerId}/messages` : '/manage/join';
  return n.organizerId ? `/manage/${n.organizerId}` : '/manage';
}

// No plain notice mail: a conversation message is mailed once by threads.deliver (with its reply address); admins get push only.
const OWN_MAIL = (kind: string) => kind === 'message.new' || kind.startsWith('admin.');

export const load = internalQuery({
  args: { notificationId: v.id('notifications') },
  handler: async (ctx, { notificationId }) => {
    const n = await ctx.db.get(notificationId);
    if (!n) return null;
    return {
      ...copyOf(n, 'de'),
      url: urlOf(ctx, n),
      tokens: await tokensOf(ctx, n.userId),
      // Only magic-link users have a readable address; Apple and Google identities keep none, so they get push only.
      email: OWN_MAIL(n.kind) ? null : await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId: n.userId }),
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
    const rows = await Promise.all(tokens.map((token) => ctx.db.query('pushTokens').withIndex('by_token', (q) => q.eq('token', token)).first()));
    await Promise.all(rows.map((row) => row && ctx.db.delete(row._id)));
  },
});

/** Never throws. shortcut: no retry and no receipt polling; add both when a missed push starts to matter. */
async function sendPush(ctx: ActionCtx, tokens: string[], title: string, body: string, url: string) {
  const dead = await expoSend(tokens.map((to) => ({ to, title, body, data: { url } })));
  if (dead.length) await ctx.runMutation(internal.notify.dropTokens, { tokens: dead }).catch((e) => console.error('notify.dropTokens failed', e));
}

/** Scheduled by notifyUser for each new row: one push per device and, if the user has an address, one email. */
export const deliver = internalAction({
  args: { notificationId: v.id('notifications') },
  handler: async (ctx, { notificationId }): Promise<void> => {
    try {
      const n = await ctx.runQuery(internal.notify.load, { notificationId });
      if (!n) return;
      await sendPush(ctx, n.tokens, n.title, n.body, n.url);
      if (!n.email) return;
      await mailTo(ctx, n.email, n.title, {
        preheader: n.body,
        title: /[.!?]$/.test(n.title) ? n.title : `${n.title}.`,
        lines: [n.body],
        cta: { label: 'In Mein Place öffnen ›', url: `${env.SITE_URL}${n.url}` },
        footer: 'Du bekommst diese Mail, weil du einen Place bei mitda verwaltest.',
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
        const emails = await ctx.runQuery(internal.notify.emailsOfUsers, { userIds: chunk });
        await Promise.all(
          emails.map((to) =>
            mailTo(ctx, to, title, { preheader: body, title: mail.title, lines: mail.lines, cta: { label: mail.cta, url: `${env.SITE_URL}${url}` }, after: mail.after, footer: mail.footer }),
          ),
        );
      } catch (e) {
        console.error('notify.pushToUsers failed', e);
      }
    }
  },
});
