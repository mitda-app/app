import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { components } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx } from './_generated/server';
import { authUserId, optionalUser } from './lib/access';
import { removeUserFollows } from './follows';
import { addBan, emailValue, identityValue, isBanned, revokeAllSessions, spreadFrom } from './lib/bans';
import { labels, text } from './lib/manage';
import { checkToken } from './lib/plan';
import { samePool } from './lib/social';
import { isLastOwner } from './lib/team';
import { removeUserLists } from './lists';
import { removeUserReports } from './reports';
import { removeUserCrew } from './crew';
import { removeUserRounds } from './rounds';
import { removeUserVisits } from './visits';

const vMethod = v.object({ name: v.string(), profile: v.any() });

/** The ban values of an Apple/Google sign-in: its account and its verified email. The magic link's profile is empty. */
async function signInValues({ name: method, profile }: { name: string; profile: any }) {
  const name = method === 'appleNative' ? 'apple' : method; // the same Apple account, either way in
  return [
    ...(typeof profile?.id === 'string' ? [{ kind: 'identity' as const, value: await identityValue(name, profile.id) }] : []),
    ...(profile?.emailVerified && typeof profile.email === 'string' ? [{ kind: 'email' as const, value: await emailValue(profile.email) }] : []),
  ];
}

/**
 * Shared createUser for all sign-in methods. Store only a display name (data minimisation); email stays in the auth component.
 * A banned Apple/Google account or email can't sign up again (docs/tech/AUTH.md "Bans"); banned magic-link addresses
 * never get the email (convex/email.ts).
 */
export const createUser = internalMutation({
  args: { method: vMethod },
  returns: v.id('users'),
  handler: async (ctx, { method }) => {
    for (const { value } of await signInValues(method)) if (await isBanned(ctx, value)) throw new ConvexError('banned');
    const name = typeof method.profile?.name === 'string' ? method.profile.name.slice(0, 30) : undefined;
    return ctx.db.insert('users', { name });
  },
});

/**
 * Every Apple/Google sign-in. A banned account's sign-in bans its provider account too: those can't be listed when the
 * ban is made, and without it, deleting the account and signing up again would lift the ban.
 */
export const onSignIn = internalMutation({
  args: { method: vMethod, userId: v.id('users') },
  returns: v.null(),
  handler: async (ctx, { method, userId }) => {
    const user = await ctx.db.get(userId);
    if (!user?.bannedAt) return null;
    // A ban caught from a shared device stays on the account only (lib/bans.ts banUser `spread`).
    const own = await ctx.db.query('bans').withIndex('by_value', (q) => q.eq('value', userId)).first();
    if (own?.reason.startsWith('device:')) return null;
    for (const { kind, value } of await signInValues(method)) await addBan(ctx, kind, value, spreadFrom(userId), undefined, user.banFull);
    return null;
  },
});

/** The signed-in user's row. Banned accounts get it too (with `bannedAt`), so the app can say so (src/app/banned.tsx). */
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
    const user = await optionalUser(ctx);
    if (!user) throw new ConvexError('signed out');
    const userId = user._id;
    const name = args.name === undefined ? undefined : text(args.name, 1, 30, 'bad name');
    const birth = args.birth;
    const year = new Date().getUTCFullYear();
    if (birth && !(Number.isInteger(birth.year) && birth.year >= year - 100 && birth.year <= year - 10 && Number.isInteger(birth.month) && birth.month >= 1 && birth.month <= 12)) {
      throw new ConvexError('bad birth');
    }
    const locked = birth !== undefined ? user.birthLocked : undefined;
    if (birth && !samePool(locked, birth, Date.now())) throw new ConvexError('age locked');
    await ctx.db.patch(userId, {
      ...(name !== undefined ? { name } : {}),
      // Interests are always saved as a pair: either the picked list, or the "everything" flag with an empty list.
      ...(args.interests ? { interests: args.allInterests ? [] : labels(args.interests, 40, 'bad interests'), allInterests: args.allInterests ?? false } : {}),
      ...(args.dropOptIn !== undefined ? { dropOptIn: args.dropOptIn } : {}),
      ...(args.crewVisible !== undefined ? { crewVisible: args.crewVisible } : {}),
      ...(birth !== undefined ? { birthYear: birth?.year, birthMonth: birth?.month } : {}),
      ...(birth && !locked ? { birthLocked: birth } : {}),
      ...(args.done ? { setupDoneAt: Date.now() } : {}),
    });
    // Picked (again) as an interest: no longer turned down ("Weniger davon", convex/less.ts).
    const less = args.interests && !args.allInterests ? user.less : undefined;
    if (less?.categories.some((c) => args.interests!.includes(c))) {
      await ctx.db.patch(userId, { less: { ...less, categories: less.categories.filter((c) => !args.interests!.includes(c)) } });
    }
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
    const userId = await authUserId(ctx);
    if (!userId) return 0;
    const guestToken = checkToken(args.guestToken);
    const votes = await ctx.db
      .query('votes')
      .withIndex('by_guest', (q) => q.eq('guestToken', guestToken))
      .take(200);
    const mine = votes.filter((vote) => !vote.userId);
    await Promise.all(mine.map((vote) => ctx.db.patch(vote._id, { userId })));
    // Plans this device made signed out become the account's: other devices show them, and the planner gets pushes.
    const plans = await ctx.db
      .query('plans')
      .withIndex('by_creator_guest', (q) => q.eq('creatorGuest', guestToken))
      .take(50);
    await Promise.all(plans.filter((p) => !p.creatorId).map((p) => ctx.db.patch(p._id, { creatorId: userId })));
    // Same for evenings saved from "Überrasch mich" (convex/evenings.ts).
    const evenings = await ctx.db
      .query('evenings')
      .withIndex('by_creator_guest', (q) => q.eq('creatorGuest', guestToken))
      .take(50);
    await Promise.all(evenings.filter((e) => !e.creatorId).map((e) => ctx.db.patch(e._id, { creatorId: userId })));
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
  // shortcut: the newest 1000 activity rows, 50 devices, 2000 votes and 500 plans; loop in batches if a user ever has more.
  // Redemptions stay: venues count them, and without the user row the id names nobody.
  // Device rows name the account (privacy text § 16); bans keep their own device key, so evasion is still caught.
  const [notifications, pushTokens, devices, challenges, votes, plans, evenings] = await Promise.all([
    ctx.db.query('notifications').withIndex('by_user', (q) => q.eq('userId', userId)).take(1000),
    ctx.db.query('pushTokens').withIndex('by_user', (q) => q.eq('userId', userId)).take(50),
    ctx.db.query('devices').withIndex('by_user', (q) => q.eq('userId', userId)).take(50),
    ctx.db.query('attestChallenges').withIndex('by_user', (q) => q.eq('userId', userId)).take(50),
    ctx.db.query('votes').withIndex('by_user', (q) => q.eq('userId', userId)).take(2000),
    ctx.db.query('plans').withIndex('by_creator', (q) => q.eq('creatorId', userId)).take(500),
    ctx.db.query('evenings').withIndex('by_creator', (q) => q.eq('creatorId', userId)).take(500),
  ]);
  await Promise.all([...notifications, ...pushTokens, ...devices, ...challenges, ...votes].map((row) => ctx.db.delete(row._id)));
  await forgetIdentities(ctx, userId);
  // Their plans and evenings stay for the others until their cleanup, but without their account or name (privacy text § 16).
  await Promise.all([...plans, ...evenings].map((p) => ctx.db.patch(p._id, { creatorId: undefined, creatorName: undefined })));
  // Social (docs/tech/SOCIAL.md): rounds, follows and lists. Other people's crewRemoved keeps the dead id; it names nobody.
  await removeUserRounds(ctx, userId);
  await removeUserCrew(ctx, userId);
  await removeUserFollows(ctx, userId);
  await removeUserLists(ctx, userId);
  await removeUserReports(ctx, userId);
  await removeUserVisits(ctx, userId);
  await ctx.db.delete(userId);
  await revokeAllSessions(ctx, userId);
}

/** Unlinks the user's email, Apple and Google identities, so the next sign-in with them creates a new user. */
async function forgetIdentities(ctx: MutationCtx, userId: Id<'users'>) {
  await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, { userId });
  await ctx.runMutation(components.authApple.provider.deleteUser, { userId });
  await ctx.runMutation(components.authGoogle.provider.deleteUser, { userId });
}

/**
 * Called by SetupGate for a session whose `users` row is gone (data reset): without it the identities still point at
 * the dead id, so every sign-in lands on it again and is signed out. Does nothing for a user that exists.
 */
export const forgetOrphan = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId && !(await ctx.db.get(userId))) await forgetIdentities(ctx, userId);
    return null;
  },
});

/** In-app account deletion (App Store requirement, GDPR art. 17). */
export const deleteAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId) await removeUser(ctx, userId);
  },
});
