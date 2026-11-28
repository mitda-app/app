// Bans (docs/tech/SECURITY.md): a ban on an account spreads to its devices, emails and sign-in identities, so a new
// account on the same phone or address is banned too. Ban rows never hold an address or provider id, only a salted hash.
import { components } from '../_generated/api';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { env } from './env';
import { normalEmail } from './loginCode';
import { ipHash } from './rateLimit';

const hash = (s: string) => ipHash(s, env.IP_HASH_SALT);
export const emailValue = async (email: string) => 'e' + (await hash(normalEmail(email)));
/** An Apple/Google account: method name + the provider's stable `sub`. */
export const identityValue = async (method: string, sub: string) => 'i' + (await hash(`${method}:${sub}`));
/** The reason of every row a user's ban spread to, so lifting it finds them again. */
export const spreadFrom = (userId: Id<'users'>) => `user:${userId}`;

export async function isBanned(ctx: QueryCtx, value: string) {
  return (await ctx.db.query('bans').withIndex('by_value', (q) => q.eq('value', value)).first()) !== null;
}

/** Adds a row unless `value` is banned already: the first ban keeps it, so lifting a later one doesn't free it. */
export async function addBan(ctx: MutationCtx, kind: Doc<'bans'>['kind'], value: string, reason: string, by?: Id<'users'>) {
  if (!(await isBanned(ctx, value))) await ctx.db.insert('bans', { kind, value, reason, by, at: Date.now() });
}

/**
 * Bans the account, its devices and verified emails, and signs it out everywhere. `by` unset = spread automatically.
 * `spread: false` bans only the account: a ban caught from a shared device must not reach the friend's own phone and
 * address (an admin who confirms the evasion bans again in full).
 */
export async function banUser(ctx: MutationCtx, userId: Id<'users'>, reason: string, by?: Id<'users'>, spread = true) {
  await ctx.db.patch(userId, { bannedAt: Date.now() });
  await addBan(ctx, 'user', userId, reason, by);
  if (spread) await spreadBan(ctx, userId, by);
  const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
  await ctx.runMutation(components.auth.public.revokeSessions, { sessionIds: sessions.map((s) => s.sessionId) });
}

async function spreadBan(ctx: MutationCtx, userId: Id<'users'>, by?: Id<'users'>) {
  const from = spreadFrom(userId);
  const devices = await ctx.db
    .query('devices')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(50);
  for (const d of devices) await addBan(ctx, 'device', d.key, from, by);
  for (const e of await ctx.runQuery(components.authEmail.verifiedEmails.getEmails, { userId })) {
    await addBan(ctx, 'email', await emailValue(e.email), from, by);
  }
  // Apple/Google accounts can't be listed per user: users.onSignIn bans them at the account's next sign-in.
}

/** Lifts a ban: the account's own row and every row its ban spread to. */
export async function unbanUser(ctx: MutationCtx, userId: Id<'users'>) {
  await ctx.db.patch(userId, { bannedAt: undefined });
  const from = spreadFrom(userId);
  const own = await ctx.db
    .query('bans')
    .withIndex('by_value', (q) => q.eq('value', userId))
    .take(10);
  // shortcut: the newest 1000 rows per kind; add a by_reason index once bans run into the thousands.
  const spread = await Promise.all(
    (['device', 'email', 'identity'] as const).map((kind) =>
      ctx.db
        .query('bans')
        .withIndex('by_kind', (q) => q.eq('kind', kind))
        .order('desc')
        .take(1000),
    ),
  );
  await Promise.all([...own, ...spread.flat().filter((b) => b.reason === from)].map((b) => ctx.db.delete(b._id)));
}
