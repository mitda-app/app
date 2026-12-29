// Bans (docs/tech/SECURITY.md): a ban on an account spreads to its devices, emails and sign-in identities, so a new
// account on the same phone or address is banned too. Ban rows never hold an address or provider id, only a salted hash.
import { components } from '../_generated/api';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { leaveGiveaways } from '../giveaways';
import { removeUserRounds } from '../rounds';
import { normalEmail } from './loginCode';
import { saltedHash } from './rateLimit';

export const emailValue = async (email: string) => 'e' + (await saltedHash(normalEmail(email)));
/** An Apple/Google account: method name + the provider's stable `sub`. */
export const identityValue = async (method: string, sub: string) => 'i' + (await saltedHash(`${method}:${sub}`));
/** The reason of every row a user's ban spread to, so lifting it finds them again. */
export const spreadFrom = (userId: Id<'users'>) => `user:${userId}`;

/** The ban row on `value`, or null. */
export async function isBanned(ctx: QueryCtx, value: string) {
  return ctx.db.query('bans').withIndex('by_value', (q) => q.eq('value', value)).first();
}

/**
 * Adds a row unless `value` is banned already: the first ban keeps it, so lifting a later one doesn't free it. A full
 * ban still makes an existing row full.
 */
export async function addBan(ctx: MutationCtx, kind: Doc<'bans'>['kind'], value: string, reason: string, by?: Id<'users'>, full?: boolean) {
  const row = await isBanned(ctx, value);
  if (!row) await ctx.db.insert('bans', { kind, value, reason, by, full: full || undefined, at: Date.now() });
  else if (full && !row.full) await ctx.db.patch(row._id, { full: true });
}

/**
 * Bans the account, its devices and verified emails. `by` unset = spread automatically. `full`: the app shows only the
 * blocked screen on its devices and the account is signed out everywhere; otherwise it stays signed in with its account
 * functions off (the app says so once per start, src/app/banned.tsx). `spread: false` bans only the account: a ban
 * caught from a shared device must not reach the friend's own phone and address (an admin who confirms the evasion
 * bans again in full). Every ban takes the account out of its open rounds (`removeUserRounds`).
 */
export async function banUser(ctx: MutationCtx, userId: Id<'users'>, reason: string, by?: Id<'users'>, spread = true, full = false) {
  await ctx.db.patch(userId, { bannedAt: Date.now(), banFull: full || undefined });
  await addBan(ctx, 'user', userId, reason, by, full);
  // Out of every round, and the rounds they host close: nobody keeps a meeting point with someone we banned.
  await removeUserRounds(ctx, userId, 'round.closed');
  await leaveGiveaways(ctx, userId, 200);
  // Their invitations leave Entdecken (and our inbox); among friends, by link, they go on.
  const shown = await ctx.db.query('gatherings').withIndex('by_host', (q) => q.eq('hostId', userId)).order('desc').take(200);
  await Promise.all(shown.filter((g) => g.publish === 'public' || g.publish === 'asked').map((g) => ctx.db.patch(g._id, { publish: 'declined', publishAskedAt: undefined })));
  if (spread) await spreadBan(ctx, userId, by, full);
  if (full) await revokeAllSessions(ctx, userId);
}

/** Signs the account out on every device. */
export async function revokeAllSessions(ctx: MutationCtx, userId: Id<'users'>) {
  const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
  await ctx.runMutation(components.auth.public.revokeSessions, { sessionIds: sessions.map((s) => s.sessionId) });
}

async function spreadBan(ctx: MutationCtx, userId: Id<'users'>, by: Id<'users'> | undefined, full: boolean) {
  const from = spreadFrom(userId);
  const devices = await ctx.db
    .query('devices')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(50);
  for (const d of devices) await addBan(ctx, 'device', d.key, from, by, full);
  for (const e of await ctx.runQuery(components.authEmail.verifiedEmails.getEmails, { userId })) {
    await addBan(ctx, 'email', await emailValue(e.email), from, by, full);
  }
  // Apple/Google accounts can't be listed per user: users.onSignIn bans them at the account's next sign-in. Until then
  // the address they proved stands for them, or deleting the account first would lift the ban.
  for (const s of await ctx.db.query('signIns').withIndex('by_user', (q) => q.eq('userId', userId)).take(5)) {
    if (s.email) await addBan(ctx, 'email', await emailValue(s.email), from, by, full);
  }
}

/** Lifts a ban: the account's own row and every row its ban spread to. */
export async function unbanUser(ctx: MutationCtx, userId: Id<'users'>) {
  await ctx.db.patch(userId, { bannedAt: undefined, banFull: undefined });
  const from = spreadFrom(userId);
  const own = await ctx.db
    .query('bans')
    .withIndex('by_value', (q) => q.eq('value', userId))
    .take(10);
  // shortcut: 1000 spread rows (devices, emails, identities); loop if one account ever spreads further.
  const spread = await ctx.db
    .query('bans')
    .withIndex('by_reason', (q) => q.eq('reason', from))
    .take(1000);
  await Promise.all([...own, ...spread].map((b) => ctx.db.delete(b._id)));
}
