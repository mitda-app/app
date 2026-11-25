import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { components } from './_generated/api';
import { internalMutation, mutation, query } from './_generated/server';
import { checkToken } from './lib/plan';
import { isLastOwner } from './lib/team';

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

/** In-app account deletion (App Store requirement, GDPR art. 17): identities, sessions, the user row, and their votes. */
export const deleteAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return;
    // A venue must not end up with members but no owner; the user hands over ownership first.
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
    await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, { userId });
    await ctx.runMutation(components.authApple.provider.deleteUser, { userId });
    await ctx.runMutation(components.authGoogle.provider.deleteUser, { userId });
    const votes = await ctx.db
      .query('votes')
      .filter((q) => q.eq(q.field('userId'), userId))
      .collect(); // shortcut: table scan; add a by_user index once votes grow past a few thousand
    await Promise.all(votes.map((vote) => ctx.db.delete(vote._id)));
    await ctx.db.delete(userId);
    const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
    await ctx.runMutation(components.auth.public.revokeSessions, { sessionIds: sessions.map((s) => s.sessionId) });
  },
});
