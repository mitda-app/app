import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { components, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { authUserId, optionalUser } from './lib/access';
import { removeUserFollows } from './follows';
import { addBan, emailValue, identityValue, isBanned, revokeAllSessions, spreadFrom } from './lib/bans';
import { cityBySlug } from './lib/city';
import { labels, text } from './lib/manage';
import { checkPersonName, personNameProblem } from './lib/names';
import { hit } from './lib/rateLimit';
import { newestText } from './lib/legal';
import { FIRST } from './lib/terms';
import { DAY } from './lib/time';
import { checkToken } from './lib/plan';
import { emailKey, isRelay, linkableEmail, linkTarget, methodOf, providerOf, verifiedEmail } from './lib/signIns';
import { samePool } from './lib/social';
import { isLastOwner } from './lib/team';
import { leaveGiveaways } from './giveaways';
import { removeUserLists } from './lists';
import { myData } from './myData';
import { forget } from './moderation';
import { removeUserReports } from './reports';
import { removeUserCrew } from './crew';
import { removeUserRounds } from './rounds';
import { removeMailsTo, switchMail } from './mails';
import { removeUserVisits } from './visits';

const vMethod = v.object({ name: v.string(), profile: v.any() });

/** The ban values of an Apple/Google sign-in: its account and its verified email. The magic link's profile is empty. */
async function signInValues({ name: method, profile }: { name: string; profile: any }) {
  const name = providerOf(method) ?? method; // the same Apple or Google account, sheet or browser
  return [
    ...(typeof profile?.id === 'string' ? [{ kind: 'identity' as const, value: await identityValue(name, profile.id) }] : []),
    ...(profile?.emailVerified && typeof profile.email === 'string' ? [{ kind: 'email' as const, value: await emailValue(profile.email) }] : []),
  ];
}

/**
 * Whether this sign-in may not be: its Apple/Google account or its verified address is banned. For `createUser` and
 * for adding a sign-in to an account (auth.ts): a banned Apple ID must not get back in through someone's fresh account.
 */
export async function bannedSignIn(ctx: QueryCtx, method: { name: string; profile: unknown }) {
  for (const { value } of await signInValues(method)) if (await isBanned(ctx, value)) return true;
  return false;
}

/**
 * The accounts that have proven this address, from our own table only (`signIns`: Apple, Google and the sign-in
 * link). Not the mail component's lookup: it allows 60 an hour per IP, and a venue's Wi-Fi on a full night would
 * have locked new people out. An account whose row is missing is simply not found: the sign-in goes on unlinked.
 */
async function ownersOf(ctx: QueryCtx, email: string) {
  const rows = await ctx.db
    .query('signIns')
    .withIndex('by_email', (q) => q.eq('emailKey', emailKey(email)))
    .take(5);
  // A row can outlive its account for a moment (deletion sweeps in batches).
  const alive = await Promise.all(rows.map(async (r) => ((await ctx.db.get(r.userId)) ? r.userId : null)));
  return alive.filter((id) => id !== null);
}

/** Notes a way in and the address it proved: one row per account and way. A sign-in without an address keeps the one we know. */
async function noteSignIn(ctx: MutationCtx, userId: Id<'users'>, method: 'apple' | 'google' | 'email', email: string | undefined, linkable = email) {
  const fields = { email, emailKey: linkable && emailKey(linkable) }; // without a key nothing links on it (`linkableEmail`)
  const row = await ctx.db
    .query('signIns')
    .withIndex('by_user', (q) => q.eq('userId', userId).eq('method', method))
    .first();
  if (!row) await ctx.db.insert('signIns', { userId, method, ...fields });
  else if (email && (row.email !== email || row.emailKey !== fields.emailKey)) await ctx.db.patch(row._id, fields);
}

/**
 * Shared createUser for all sign-in methods: the library calls it when a sign-in has no account yet, and signs in
 * whatever id comes back. So this is where accounts link (docs/tech/AUTH.md "Linking"): a sign-in whose address is
 * verified and already belongs to one account gets that account, and a sign-in added on purpose in Konto gets the
 * account that asked. Otherwise a new user: only a display name here, the address in `signIns` or the auth component.
 * A banned Apple/Google account or email can't sign up again (docs/tech/AUTH.md "Bans").
 */
export const createUser = internalMutation({
  args: { method: vMethod },
  returns: v.id('users'),
  handler: async (ctx, { method }) => {
    if (await bannedSignIn(ctx, method)) throw new ConvexError('banned');
    // "Anmeldung hinzufügen" (auth.ts `link`): set and used inside one transaction, so it can only be the caller's own.
    const intent = await ctx.db
      .query('linkIntents')
      .withIndex('by_live', (q) => q.eq('live', true))
      .first();
    if (intent) {
      await ctx.db.delete(intent._id);
      // Deleted in the meantime: an ordinary sign-in then.
      if (await ctx.db.get(intent.userId)) return intent.userId;
    }
    const email = linkableEmail(method.name, method.profile);
    const owner = email ? linkTarget(await ownersOf(ctx, email)) : null;
    if (owner) return owner as Id<'users'>;
    // Apple's native sheet: the name is the client's word. One that fails the name check is dropped, and setup asks for it.
    const said = typeof method.profile?.name === 'string' ? method.profile.name.slice(0, 30) : undefined;
    const name = said && !personNameProblem(said) ? said : undefined;
    // Signing in shows the line that accepts the Nutzungsbedingungen (`legal.signIn`): the account starts on the version in force.
    return ctx.db.insert('users', { name, terms: { version: (await newestText(ctx, 'terms')).version, at: Date.now() } });
  },
});

/**
 * Every sign-in, the first included (Apple, Google, and the sign-in link through our own completion in auth.ts). Notes
 * the way in and the address it proved (`signIns`). A banned account's sign-in bans its provider account too: those can't be listed when the ban is made, and without it,
 * deleting the account and signing up again would lift the ban.
 */
export const onSignIn = internalMutation({
  args: { method: vMethod, userId: v.id('users') },
  returns: v.null(),
  handler: async (ctx, { method, userId }) => {
    const way = methodOf(method.name);
    const email = verifiedEmail(method.profile);
    // The sign-in link without an address: an account that signed in with a second address of its own (auth.ts). Nothing to note.
    if (way && (way !== 'email' || email)) await noteSignIn(ctx, userId, way, email, linkableEmail(method.name, method.profile));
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

/**
 * Konto → "Anmeldung": the ways into this account and the address each one proved, so someone with several addresses
 * can tell which account this is. Apple's forwarding address says nothing to its owner: `hidden` instead.
 */
export const signIns = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    return userId ? waysOf(ctx, userId) : [];
  },
});

/** The ways into an account with the address each one proved: Konto's own list, and an admin helping someone back in. */
export async function waysOf(ctx: QueryCtx, userId: Id<'users'>) {
  const [mails, rows] = await Promise.all([
    ctx.runQuery(components.authEmail.verifiedEmails.getEmails, { userId }),
    ctx.db
      .query('signIns')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .take(5),
  ]);
  return [
    ...mails.map((m) => ({ method: 'email' as const, email: m.email as string | null, hidden: false })),
    // The sign-in link's address is shown from its component, above.
    ...rows.filter((r) => r.method !== 'email').map((r) => {
      const hidden = !!r.email && isRelay(r.email);
      return { method: r.method as 'apple' | 'google', email: hidden ? null : (r.email ?? null), hidden };
    }),
  ];
}

/** Setup answers (name, interests, Drop), saved step by step; `done` marks setup finished. Also the notification switches and what the app shows (language, region). */
export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    interests: v.optional(v.array(v.string())),
    allInterests: v.optional(v.boolean()),
    dropOptIn: v.optional(v.boolean()),
    crewVisible: v.optional(v.boolean()), // docs/tech/SOCIAL.md: off = the crew sees none of my saves and votes
    // Einstellungen → Mitteilungen: one of the kinds that are on until switched off (lib/notify.ts). The Drop stays `dropOptIn`.
    push: v.optional(v.object({ kind: v.union(v.literal('plans'), v.literal('places'), v.literal('morning'), v.literal('news')), on: v.boolean() })),
    // Einstellungen → Mitteilungen → "Per Mail" (lib/mailOff.ts).
    mail: v.optional(v.object({ kind: v.union(v.literal('push'), v.literal('notice')), on: v.boolean() })),
    // What the app shows on this device, sent at sign-in and when it changes: pushes and mails follow the language, the Drop's push the region.
    lang: v.optional(v.union(v.literal('de'), v.literal('en'))),
    citySlug: v.optional(v.string()),
    birth: v.optional(v.union(v.null(), v.object({ year: v.number(), month: v.number() }))), // null = remove
    done: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const user = await optionalUser(ctx);
    if (!user) throw new ConvexError('signed out');
    const userId = user._id;
    const name = args.name === undefined ? undefined : checkPersonName(text(args.name, 1, 30, 'bad name'));
    const birth = args.birth;
    const year = new Date().getUTCFullYear();
    if (birth && !(Number.isInteger(birth.year) && birth.year >= year - 100 && birth.year <= year - 10 && Number.isInteger(birth.month) && birth.month >= 1 && birth.month <= 12)) {
      throw new ConvexError('bad birth');
    }
    const locked = birth !== undefined ? user.birthLocked : undefined;
    if (birth && !samePool(locked, birth, Date.now())) throw new ConvexError('age locked');
    // An unknown region changes nothing: the device may know one this backend no longer has.
    const city = args.citySlug ? await cityBySlug(ctx, args.citySlug) : null;
    const off = args.push && [...(user.pushOff ?? []).filter((k) => k !== args.push!.kind), ...(args.push.on ? [] : [args.push.kind])];
    await ctx.db.patch(userId, {
      ...(off ? { pushOff: off.length ? off : undefined } : {}),
      ...(args.lang ? { lang: args.lang } : {}),
      ...(city ? { cityId: city._id } : {}),
      ...(name !== undefined ? { name } : {}),
      // Interests are always saved as a pair: either the picked list, or the "everything" flag with an empty list.
      ...(args.interests ? { interests: args.allInterests ? [] : labels(args.interests, 40, 'bad interests'), allInterests: args.allInterests ?? false } : {}),
      ...(args.dropOptIn !== undefined ? { dropOptIn: args.dropOptIn } : {}),
      ...(args.crewVisible !== undefined ? { crewVisible: args.crewVisible } : {}),
      ...(birth !== undefined ? { birthYear: birth?.year, birthMonth: birth?.month } : {}),
      ...(birth && !locked ? { birthLocked: birth } : {}),
      ...(args.done ? { setupDoneAt: Date.now() } : {}),
    });
    if (args.mail) await switchMail(ctx, userId, args.mail.kind, !args.mail.on);
    // Picked (again) as an interest: no longer turned down ("Weniger davon", convex/less.ts).
    const less = args.interests && !args.allInterests ? user.less : undefined;
    if (less?.categories.some((c) => args.interests!.includes(c))) {
      await ctx.db.patch(userId, { less: { ...less, categories: less.categories.filter((c) => !args.interests!.includes(c)) } });
    }
  },
});

/** "Zustimmen" on the changed Nutzungsbedingungen (docs/tech/LEGAL.md "Consent to changed terms"): the account is on the version it was shown. */
export const acceptTerms = mutation({
  args: { version: v.optional(v.string()) }, // the one the app showed; a build that names none shows the first
  returns: v.null(),
  handler: async (ctx, { version = FIRST.version }) => {
    if (version !== (await newestText(ctx, 'terms')).version) throw new ConvexError('terms outdated');
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError('signed out');
    await ctx.db.patch(userId, { terms: { version, at: Date.now() } });
    return null;
  },
});

/** "Meine Daten" in Konto (GDPR Art. 15 and 20): everything tied to the account as one JSON text (convex/myData.ts). A banned account may ask too. */
export const exportData = mutation({
  // `device` (1.64): what the phone keeps for the ranking, so the file names it too. Read for the file, never stored.
  args: { device: v.optional(v.object({ opened: v.array(v.string()), shown: v.record(v.string(), v.number()) })) },
  returns: v.string(),
  handler: async (ctx, { device }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError('signed out');
    await hit(ctx, `export:${userId}`, 5, DAY);
    return myData(ctx, userId, device && { opened: device.opened.slice(0, 200), shown: Object.fromEntries(Object.entries(device.shown).slice(0, 300)) });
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
    // And for Einladungen (convex/gatherings.ts): the ones this device hosts, and its answers.
    const hosted = await ctx.db
      .query('gatherings')
      .withIndex('by_host_guest', (q) => q.eq('hostGuest', guestToken))
      .take(50);
    await Promise.all(hosted.filter((g) => !g.hostId).map((g) => ctx.db.patch(g._id, { hostId: userId })));
    const replies = await ctx.db
      .query('gatheringReplies')
      .withIndex('by_guest', (q) => q.eq('guestToken', guestToken))
      .take(100);
    await Promise.all(replies.filter((r) => !r.userId).map((r) => ctx.db.patch(r._id, { userId })));
    return mine.length;
  },
});

const BATCH = 200;
// Rows that name the account, by the index that finds them: deleted, or (with fields) kept without the person.
const OWN = [
  ['notifications', 'by_user', 'userId'],
  ['pushTokens', 'by_user', 'userId'],
  // Device rows name the account (privacy text § 16); bans keep their own device key, so evasion is still caught.
  ['devices', 'by_user', 'userId'],
  ['attestChallenges', 'by_user', 'userId'],
  ['votes', 'by_user', 'userId'],
  ['gatheringReplies', 'by_user', 'userId'],
  ['signIns', 'by_user', 'userId'],
  ['linkIntents', 'by_user', 'userId'],
  // "Wie komm ich heim?" set on their device: the reminder stays the device's, without the account (it goes after the night).
  ['homeReminders', 'by_user', 'userId', { userId: undefined }],
  // Join/claim requests hold contact details.
  ['requests', 'by_user', 'userId'],
  // Their plans and evenings stay for the others until their cleanup, but without their account or name (privacy text § 16).
  ['plans', 'by_creator', 'creatorId', { creatorId: undefined, creatorName: undefined }],
  ['evenings', 'by_creator', 'creatorId', { creatorId: undefined, creatorName: undefined }],
  // Their Einladungen stay for the guests until their cleanup, without the account or name, like their plans.
  ['gatherings', 'by_host', 'hostId', { hostId: undefined, hostName: undefined, publish: undefined, publishRequest: undefined, publishReply: undefined }],
  // What they wrote for a Place stays the Place's conversation; who wrote it, from which address and the mail as sent do not.
  ['messages', 'by_user', 'userId', { userId: undefined, sender: undefined, raw: undefined }],
  // Signals stay for the alerts (90 days) by their device; reports about them stay for moderation, without the account.
  ['securityEvents', 'by_user', 'userId', { userId: undefined }],
  ['reports', 'by_about', 'aboutId', { aboutId: undefined }],
] as const;
// Left as dead ids that name nobody: invites they made or used (dead with their membership, team.ts `acceptInvite`),
// others' `crewSeen` (capped list) and `crewOut.joined` (gone after two nights), like others' crewRemoved.
// Cleared by their own modules (rounds, crew, follows, lists, reports, visits), which cap a batch: a row left means another pass.
const THEIRS = [
  ['rounds', 'by_host', 'hostId'],
  ['roundMembers', 'by_user', 'userId'],
  ['roundSays', 'by_user', 'userId'],
  ['roundLive', 'by_user', 'userId'],
  ['roundMates', 'by_pair', 'userId'],
  ['roundMates', 'by_mate', 'mateId'],
  ['crewLinks', 'by_user', 'userId'],
  ['crewAsks', 'by_user', 'userId'],
  ['crewAsks', 'by_mate', 'mateId'],
  ['crewOut', 'by_user_day', 'userId'],
  ['crewHome', 'by_user_day', 'userId'],
  ['follows', 'by_user', 'userId'],
  ['lists', 'by_owner', 'ownerId'],
  ['reports', 'by_user', 'userId'],
  ['visits', 'by_user_day', 'userId'],
] as const;

/**
 * One pass over everything that names the account, a batch per table. Returns whether something is left: `removeUser`
 * and `sweep` call it until nothing is, so deletion finishes whatever the account holds. `threads`: conversations that
 * were the person's alone (their request to us, never a Place's), deleted with their attachments.
 * Redemptions stay: venues count them, and without the user row the id names nobody.
 */
async function clearUser(ctx: MutationCtx, userId: Id<'users'>, threads: Id<'threads'>[]) {
  // The tables differ in type only; each index starts with the field named beside it.
  const by = (table: string, index: string, field: string) => (ctx.db.query(table as 'votes') as any).withIndex(index, (q: any) => q.eq(field, userId));
  let more = false;
  // What the model said about their invitations, words of theirs included, before the rows below lose the account.
  for (const g of await ctx.db.query('gatherings').withIndex('by_host', (q) => q.eq('hostId', userId)).take(BATCH)) await forget(ctx, g._id);
  for (const [table, index, field, blank] of OWN) {
    const rows: { _id: Id<'votes'> }[] = await by(table, index, field).take(BATCH);
    await Promise.all(rows.map((row) => (blank ? ctx.db.patch(row._id, blank as object) : ctx.db.delete(row._id))));
    more ||= rows.length === BATCH;
  }
  for (const threadId of threads) {
    const messages = await ctx.db
      .query('messages')
      .withIndex('by_thread', (q) => q.eq('threadId', threadId))
      .take(BATCH);
    for (const m of messages) {
      await Promise.all((m.attachments ?? []).map((a) => ctx.storage.delete(a.storageId)));
      await ctx.db.delete(m._id);
    }
    if (messages.length === BATCH) more = true;
    else if (await ctx.db.get(threadId)) await ctx.db.delete(threadId);
  }
  if (await leaveGiveaways(ctx, userId, BATCH)) more = true;
  // Social (docs/tech/SOCIAL.md): rounds, crew, follows and lists. Other people's crewRemoved keeps the dead id; it names nobody.
  await removeUserRounds(ctx, userId, 'round.off');
  await removeUserCrew(ctx, userId);
  await removeUserFollows(ctx, userId);
  await removeUserLists(ctx, userId);
  await removeUserReports(ctx, userId);
  await removeUserVisits(ctx, userId);
  const left = await Promise.all(THEIRS.map(([table, index, field]) => by(table, index, field).first()));
  return more || left.some((row) => row !== null);
}

/**
 * Removes a user for good: identities, sessions, the user row, their votes, memberships, requests, activity and push
 * tokens, and their name from what stays for others (plans, a Place's conversation). Shared by `deleteAccount` and the
 * admin's `adminContent.deleteUser`. Throws 'last owner' while a venue would be left with members but no owner.
 * What one transaction can't hold is finished by `sweep`.
 */
export async function removeUser(ctx: MutationCtx, userId: Id<'users'>) {
  // A venue must not end up with members but no owner; ownership is handed over first. The throw
  // rolls back the seats this loop already deleted.
  for await (const mine of ctx.db.query('memberships').withIndex('by_user', (q) => q.eq('userId', userId))) {
    const team = await ctx.db
      .query('memberships')
      .withIndex('by_organizer', (q) => q.eq('organizerId', mine.organizerId))
      .take(200);
    if (team.length > 1 && isLastOwner(team, mine._id)) throw new ConvexError('last owner');
    await ctx.db.delete(mine._id);
  }
  // The conversation about a request that never became a Place is the person's alone: it goes with the request.
  const threads: Id<'threads'>[] = [];
  for await (const request of ctx.db.query('requests').withIndex('by_user', (q) => q.eq('userId', userId))) {
    const thread = await ctx.db
      .query('threads')
      .withIndex('by_request', (q) => q.eq('requestId', request._id))
      .first();
    if (thread && !thread.organizerId) threads.push(thread._id);
  }
  // Its addresses are known only until the identities go.
  const [own, ways] = await Promise.all([
    ctx.runQuery(components.authEmail.verifiedEmails.getEmails, { userId }),
    ctx.db.query('signIns').withIndex('by_user', (q) => q.eq('userId', userId)).take(20),
  ]);
  await removeMailsTo(ctx, [...own.map((m) => m.email), ...ways.flatMap((w) => (w.email ? [w.email] : []))]);
  const more = await clearUser(ctx, userId, threads);
  await forgetIdentities(ctx, userId);
  await ctx.db.delete(userId);
  await revokeAllSessions(ctx, userId);
  if (more) await ctx.scheduler.runAfter(0, internal.users.sweep, { userId, threads });
}

/** The rest of an account deletion that was too big for one transaction (`removeUser`): batch after batch until nothing is left. */
export const sweep = internalMutation({
  args: { userId: v.id('users'), threads: v.array(v.id('threads')), pass: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, { userId, threads, pass = 1 }) => {
    if (!(await clearUser(ctx, userId, threads))) return null;
    // A row no pass removes must not loop for ever: 500 passes clear 100,000 rows per table.
    if (pass >= 500) console.error(`users.sweep: rows of ${userId} are left after ${pass} passes`);
    else await ctx.scheduler.runAfter(0, internal.users.sweep, { userId, threads, pass: pass + 1 });
    return null;
  },
});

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
    if (userId && !(await ctx.db.get(userId))) {
      await forgetIdentities(ctx, userId);
      // The dead id's addresses too, or the next sign-in with one of them would look them up for nothing.
      for (const table of ['signIns', 'linkIntents'] as const) {
        const rows = await ctx.db
          .query(table)
          .withIndex('by_user', (q) => q.eq('userId', userId))
          .take(20);
        await Promise.all(rows.map((row) => ctx.db.delete(row._id)));
      }
    }
    return null;
  },
});

/**
 * Once after deploy: `npx convex run users:backfillSignIns`. Accounts that signed in by link before `signIns` kept
 * that address get their row (the mail component lists an account's addresses, not all addresses), so an Apple or
 * Google sign-in with the same address links to them at once instead of after their next sign-in. Safe to run again.
 */
export const backfillSignIns = internalMutation({
  args: { cursor: v.optional(v.string()) },
  returns: v.number(),
  handler: async (ctx, { cursor }): Promise<number> => {
    const page = await ctx.db.query('users').paginate({ cursor: cursor ?? null, numItems: 100 });
    let noted = 0;
    for (const user of page.page) {
      const mails = await ctx.runQuery(components.authEmail.verifiedEmails.getEmails, { userId: user._id });
      const mail = mails.find((m) => m.isPrimary) ?? mails[0];
      const has = await ctx.db
        .query('signIns')
        .withIndex('by_user', (q) => q.eq('userId', user._id).eq('method', 'email'))
        .first();
      if (!mail || has) continue;
      await noteSignIn(ctx, user._id, 'email', mail.email);
      noted += 1;
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.users.backfillSignIns, { cursor: page.continueCursor });
    return noted;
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
