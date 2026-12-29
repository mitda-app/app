// Activity list, push tokens and delivery (docs/tech/MANAGE.md "Notifications"). Rows are written by convex/lib/notify.ts.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import type { ActionCtx, QueryCtx } from './_generated/server';
import { internalAction, internalMutation, internalQuery, mutation, query } from './_generated/server';
import { authUserId, requireUser } from './lib/access';
import { mailOf } from './lib/address';
import { env } from './lib/env';
import { noticeMail } from './lib/mail';
import { canOff, offToken } from './lib/mailOff';
import { channelFor, copyOf, isPushKey, isUrgent, langOf, pushText, wants, type Lang, type SendKind } from './lib/notify';
import { isExpoToken, isPushToken, mailTo, pushSend } from './lib/send';

const CHUNK = 100; // users per batch in pushToUsers

// --- Push tokens ---

/** Call after the OS permission was granted and on every app start (tokens rotate). */
export const registerPushToken = mutation({
  // `channels`: the Android channels this build made (lib/notify.ts CHANNEL). Builds from before send none and get every push on their default channel.
  args: { token: v.string(), platform: v.union(v.literal('ios'), v.literal('android')), channels: v.optional(v.array(v.string())) },
  returns: v.null(),
  handler: async (ctx, { token, platform, ...sent }) => {
    const channels = sent.channels?.slice(0, 20).map((c) => c.slice(0, 40));
    const user = await requireUser(ctx, true);
    if (!isPushToken(token)) throw new ConvexError('bad token');
    const row = await ctx.db
      .query('pushTokens')
      .withIndex('by_token', (q) => q.eq('token', token))
      .first();
    // Nearly every start: nothing changed.
    if (row && row.userId === user._id && row.platform === platform && JSON.stringify(row.channels) === JSON.stringify(channels)) return null;
    // One device, one user: a token that belonged to someone else moves to whoever is signed in now.
    if (row) await ctx.db.patch(row._id, { userId: user._id, platform, channels });
    else await ctx.db.insert('pushTokens', { userId: user._id, token, platform, channels });
    // At most 10 devices per user (also keeps account deletion complete): the oldest go.
    const mine = await ctx.db
      .query('pushTokens')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .order('desc')
      .take(50);
    // A build that registers the device's own token replaced one that sent an Expo token: that row goes, or the phone gets
    // every push twice. shortcut: a second phone of the same platform still on an old build loses push until its next start.
    const replaced = isExpoToken(token) ? [] : mine.filter((r) => r.platform === platform && isExpoToken(r.token));
    await Promise.all([...new Set([...replaced, ...mine.slice(10)])].map((old) => ctx.db.delete(old._id)));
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
    const user = await requireUser(ctx, true);
    const rows = ids
      ? await Promise.all(ids.slice(0, 200).map((id) => ctx.db.get(id)))
      : await unread(ctx, user._id, 500); // shortcut: one pass of 500; loop if anyone ever has more unread
    const now = Date.now();
    await Promise.all(rows.map((n) => n && n.userId === user._id && !n.readAt && ctx.db.patch(n._id, { readAt: now })));
    return null;
  },
});

// --- Delivery ---

type Device = { to: string; channelId?: string };

/** The account's devices, each with the kind's Android channel when its build has it. */
async function devicesOf(ctx: QueryCtx, userId: Id<'users'>, kind: SendKind): Promise<Device[]> {
  const rows = await ctx.db
    .query('pushTokens')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(20);
  return rows.map((r) => ({ to: r.token, channelId: channelFor(r, kind) }));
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
  if (n.kind.startsWith('terms.') && n.organizerId) return `/manage/${n.organizerId}/terms`;
  return n.organizerId ? `/manage/${n.organizerId}` : '/manage';
}

// No plain notice mail: a conversation message is mailed once by threads.fanOut (with its reply address), changed terms by legal.tell; admins get push only.
const hasOwnMail = (kind: string) => kind === 'message.new' || kind.startsWith('terms.') || kind.startsWith('admin.');

export const load = internalQuery({
  args: { notificationId: v.id('notifications') },
  handler: async (ctx, { notificationId }) => {
    const n = await ctx.db.get(notificationId);
    if (!n) return null;
    const user = await ctx.db.get(n.userId);
    const lang = langOf(user?.lang);
    return {
      ...copyOf(n, lang),
      kind: n.kind,
      lang,
      url: urlOf(ctx, n),
      devices: await devicesOf(ctx, n.userId, 'default'),
      // The sign-in link's address, or the one Apple or Google verified (lib/address.ts).
      email: hasOwnMail(n.kind) || (canOff(n.kind) && user?.mailOff?.includes('notice')) ? null : await mailOf(ctx, n.userId),
      userId: n.userId,
    };
  },
});

/**
 * Who of `userIds` gets a push of this kind, and how: their language, their devices, and (`mail`) the address of an
 * account that has one but no device a push could reach. Accounts that switched the kind off are left out.
 */
export const recipients = internalQuery({
  args: { userIds: v.array(v.id('users')), kind: v.string(), mail: v.boolean() },
  handler: async (ctx, { userIds, mail, ...args }) => {
    const kind = args.kind as SendKind;
    const people = await Promise.all(
      userIds.map(async (userId) => {
        const user = await ctx.db.get(userId);
        if (!user || !wants(user, kind)) return null;
        const devices = await devicesOf(ctx, userId, kind);
        return { userId, lang: langOf(user.lang), devices, email: mail && devices.length === 0 && !user.mailOff?.includes('push') ? await mailOf(ctx, userId) : null };
      }),
    );
    return people.filter((p) => p !== null);
  },
});

export const dropTokens = internalMutation({
  args: { tokens: v.array(v.string()) },
  handler: async (ctx, { tokens }) => {
    const rows = await Promise.all(tokens.map((token) => ctx.db.query('pushTokens').withIndex('by_token', (q) => q.eq('token', token)).first()));
    await Promise.all(rows.map((row) => row && ctx.db.delete(row._id)));
  },
});

/** Never throws. shortcut: no retry and no receipt polling; add both when a missed push starts to matter. */
async function sendPush(ctx: ActionCtx, devices: Device[], title: string, body: string, url: string, urgent = false) {
  // No channel named: the build's default one, as before channels were sent (a build without the channel still shows the push).
  const dead = await pushSend(ctx, devices.map(({ to, channelId }) => ({ to, title, body, data: { url }, ...(channelId && { channelId }), ...(urgent && { sound: 'default' }) })));
  if (dead.length) await ctx.runMutation(internal.notify.dropTokens, { tokens: dead }).catch((e) => console.error('notify.dropTokens failed', e));
}

/** Scheduled by notifyUser for each new row: one push per device and, if the user has an address, one email. */
export const deliver = internalAction({
  args: { notificationId: v.id('notifications') },
  handler: async (ctx, { notificationId }): Promise<void> => {
    try {
      const n = await ctx.runQuery(internal.notify.load, { notificationId });
      if (!n) return;
      await sendPush(ctx, n.devices, n.title, n.body, n.url);
      if (!n.email) return;
      const { subject, mail } = noticeMail(n.kind, n.title, n.body, `${env.SITE_URL}${n.url}`, n.lang);
      await mailTo(ctx, 'notice', n.email, subject, mail, 2000, { standIn: true, off: canOff(n.kind) ? await offToken(n.userId, 'notice') : undefined });
    } catch (e) {
      console.error('notify.deliver failed', e);
    }
  },
});

/**
 * One push to many users (lib/notify.ts `pushTo`): each in their language, on the kind's channel, and only to who has
 * the kind switched on. An account with an address and no device gets the text's mail instead, where it has one
 * (docs/tech/MAIL.md "Where push cannot reach"). Picking the audience is the caller's job: no marketing push to users
 * known to be under 16, no alcohol in the text unless all are 18+ (docs/tech/AGE.md rule 8).
 */
export const pushToUsers = internalAction({
  args: {
    userIds: v.array(v.id('users')),
    key: v.string(),
    args: v.record(v.string(), v.union(v.string(), v.number())),
    url: v.string(),
    kind: v.optional(v.string()),
    mail: v.optional(v.boolean()),
  },
  handler: async (ctx, { userIds, key, args, url, ...opts }): Promise<void> => {
    if (!isPushKey(key)) return console.error('notify.pushToUsers: unknown text', key);
    const texts = new Map<Lang, ReturnType<typeof pushText>>();
    const textIn = (lang: Lang) => texts.get(lang) ?? texts.set(lang, pushText(key, args, lang)).get(lang)!;
    const kind = opts.kind ?? textIn('de').kind;
    const mails = opts.mail !== false && !!textIn('de').mail && !!env.RESEND_API_KEY;
    for (let i = 0; i < userIds.length; i += CHUNK) {
      try {
        const people = await ctx.runQuery(internal.notify.recipients, { userIds: userIds.slice(i, i + CHUNK), kind, mail: mails });
        for (const lang of ['de', 'en'] as const) {
          const devices = people.filter((p) => p.lang === lang).flatMap((p) => p.devices);
          if (devices.length) await sendPush(ctx, devices, textIn(lang).title, textIn(lang).body, url, isUrgent(key, args));
        }
        for (const p of people) {
          const { title, body, mail } = textIn(p.lang);
          if (!p.email || !mail) continue;
          await mailTo(ctx, 'push', p.email, title, { ...mail, lang: p.lang, preheader: body, cta: { label: mail.cta, url: `${env.SITE_URL}${url}` } }, 2000, { standIn: true, off: await offToken(p.userId, 'push') });
        }
      } catch (e) {
        console.error('notify.pushToUsers failed', e);
      }
    }
  },
});
