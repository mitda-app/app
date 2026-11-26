import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { components } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx } from './_generated/server';
import { removeUserFollows } from './follows';
import { labels } from './lib/manage';
import { checkToken } from './lib/plan';
import { isLastOwner } from './lib/team';
import { removeUserLists } from './lists';
import { removeUserRounds } from './rounds';

/** Shared createUser for all sign-in methods. Store only a display name (data minimisation); email stays in the auth component. */
export const createUser = internalMutation({
  args: { method: v.object({ name: v.string(), profile: v.any() }) },
  returns: v.id('users'),
  handler: async (ctx, { method }) => {
    const name = typeof method.profile?.name === 'string' ? method.profile.name.slice(0, 30) : undefined;
    return ctx.db.insert('users', { name });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    return userId ? await ctx.db.get(userId) : null;
  },
});

/** Setup answers (name, interests, Drop), saved step by step; `done` marks setup finished. */
export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    interests: v.optional(v.array(v.string())),
    allInterests: v.optional(v.boolean()),
    dropOptIn: v.optional(v.boolean()),
    crewVisible: v.optional(v.boolean()), // docs/tech/SOCIAL.md: off = the crew sees none of my saves and votes
    birth: v.optional(v.union(v.null(), v.object({ year: v.number(), month: v.number() }))), // null = remove
    done: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError('signed out');
    const name = args.name?.trim().replace(/\s+/g, ' ');
    if (name !== undefined && (name.length === 0 || name.length > 30)) throw new ConvexError('bad name');
    const birth = args.birth;
    const year = new Date().getUTCFullYear();
    if (birth && !(Number.isInteger(birth.year) && birth.year >= year - 100 && birth.year <= year - 10 && Number.isInteger(birth.month) && birth.month >= 1 && birth.month <= 12)) {
      throw new ConvexError('bad birth');
    }
    await ctx.db.patch(userId, {
      ...(name !== undefined ? { name } : {}),
      // Interests are always saved as a pair: either the picked list, or the "everything" flag with an empty list.
      ...(args.interests ? { interests: args.allInterests ? [] : labels(args.interests, 40, 'bad interests'), allInterests: args.allInterests ?? false } : {}),
      ...(args.dropOptIn !== undefined ? { dropOptIn: args.dropOptIn } : {}),
      ...(args.crewVisible !== undefined ? { crewVisible: args.crewVisible } : {}),
      ...(birth !== undefined ? { birthYear: birth?.year, birthMonth: birth?.month } : {}),
      ...(args.done ? { setupDoneAt: Date.now() } : {}),
    });
  },
});

/** First admins: `npx convex run users:setAdmin '{"userId":"<id>","isAdmin":true}'` (id from the Convex dashboard, table users). */
export const setAdmin = internalMutation({
  args: { userId: v.id('users'), isAdmin: v.boolean() },
  handler: (ctx, { userId, isAdmin }) => ctx.db.patch(userId, { isAdmin }),
});

/** After sign-up: attach this device's guest votes to the account (SHARING.md "link existing guest votes"). */
export const claimGuestVotes = mutation({
  args: { guestToken: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return 0;
    const guestToken = checkToken(args.guestToken);
    const votes = await ctx.db
      .query('votes')
      .withIndex('by_guest', (q) => q.eq('guestToken', guestToken))
      .take(200);
    const mine = votes.filter((vote) => !vote.userId);
    await Promise.all(mine.map((vote) => ctx.db.patch(vote._id, { userId })));
    return mine.length;
  },
});

/**
 * Removes a user for good: identities, sessions, the user row, their votes, memberships, requests, activity and push tokens.
 * Shared by `deleteAccount` and the admin's `adminContent.deleteUser`. Throws 'last owner' while a venue would be left
 * with members but no owner.
 */
export async function removeUser(ctx: MutationCtx, userId: Id<'users'>) {
  // A venue must not end up with members but no owner; ownership is handed over first.
  const memberships = await ctx.db
    .query('memberships')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(50);
  for (const mine of memberships) {
    const team = await ctx.db
      .query('memberships')
      .withIndex('by_organizer', (q) => q.eq('organizerId', mine.organizerId))
      .take(200);
    if (team.length > 1 && isLastOwner(team, mine._id)) throw new ConvexError('last owner');
    await ctx.db.delete(mine._id);
  }
  // Join/claim requests hold contact details.
  const requests = await ctx.db
    .query('requests')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(200);
  await Promise.all(requests.map((r) => ctx.db.delete(r._id)));
  // shortcut: the newest 1000 activity rows and 50 devices; loop in batches if a user ever has more.
  // Redemptions stay: venues count them, and without the user row the id names nobody.
  const notifications = await ctx.db
    .query('notifications')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(1000);
  const pushTokens = await ctx.db
    .query('pushTokens')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(50);
  await Promise.all([...notifications, ...pushTokens].map((row) => ctx.db.delete(row._id)));
  await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, { userId });
  await ctx.runMutation(components.authApple.provider.deleteUser, { userId });
  await ctx.runMutation(components.authGoogle.provider.deleteUser, { userId });
  const votes = await ctx.db
    .query('votes')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .collect();
  await Promise.all(votes.map((vote) => ctx.db.delete(vote._id)));
  // Social (docs/tech/SOCIAL.md): rounds, follows and lists. Other people's crewRemoved keeps the dead id; it names nobody.
  await removeUserRounds(ctx, userId);
  await removeUserFollows(ctx, userId);
  await removeUserLists(ctx, userId);
  await ctx.db.delete(userId);
  const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
  await ctx.runMutation(components.auth.public.revokeSessions, { sessionIds: sessions.map((s) => s.sessionId) });
}

/** In-app account deletion (App Store requirement, GDPR art. 17). */
export const deleteAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId) await removeUser(ctx, userId);
  },
});
