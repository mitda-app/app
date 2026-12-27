// The way into the database dashboard (docs/tech/SECURITY.md "The database dashboard"): an admin gets a link that works
// once within a minute, and the browser that opens it a session of an hour. The proxy asks /database-gate (convex/http.ts)
// before every request. The admin key is still asked for behind it, and is never part of the link.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalMutation, internalQuery, mutation, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, requireAdmin } from './lib/access';
import { LINK_MS, SESSION_MS } from './lib/databaseGate';
import { env } from './lib/env';
import { hit, saltedHash } from './lib/rateLimit';
import { HOUR } from './lib/time';
import { newToken } from './lib/token';

type Kind = 'link' | 'session';

/** Only the hash is stored: who reads this table can't get in with it. */
async function issue(ctx: MutationCtx, userId: Id<'users'>, kind: Kind) {
  const token = newToken();
  const expiresAt = Date.now() + (kind === 'link' ? LINK_MS : SESSION_MS);
  const id = await ctx.db.insert('databaseKeys', { hash: await saltedHash(token), kind, userId, expiresAt });
  await ctx.scheduler.runAt(expiresAt, internal.database.expire, { id });
  return token;
}

/** The row behind a token while it holds and its owner is still an admin. */
async function valid(ctx: QueryCtx, token: string, kind: Kind, now: number) {
  const hash = await saltedHash(token);
  const row = await ctx.db.query('databaseKeys').withIndex('by_hash', (q) => q.eq('hash', hash)).unique();
  if (!row || row.kind !== kind || row.expiresAt <= now) return null;
  const user = await ctx.db.get(row.userId);
  return user?.isAdmin && !user.bannedAt ? row : null;
}

/** "Datenbank öffnen": the one-time link. */
export const open = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const user = await requireAdmin(ctx);
    await hit(ctx, `database:${user._id}`, 20, HOUR);
    await audit(ctx, { user }, 'admin.database.open');
    return `${env.DASHBOARD_URL}/?open=${await issue(ctx, user._id, 'link')}`;
  },
});

/** Uses the link up: the session's token, or null. */
export const redeem = internalMutation({
  args: { token: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { token }) => {
    const row = await valid(ctx, token, 'link', Date.now());
    if (!row) return null;
    await ctx.db.delete(row._id);
    return await issue(ctx, row.userId, 'session');
  },
});

export const allowed = internalQuery({
  args: { token: v.string(), now: v.number() },
  returns: v.boolean(),
  handler: async (ctx, { token, now }) => (await valid(ctx, token, 'session', now)) !== null,
});

export const expire = internalMutation({
  args: { id: v.id('databaseKeys') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id);
    return null;
  },
});
