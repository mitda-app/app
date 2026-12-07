// Where mail to an account goes (docs/tech/AUTH.md "Linking").
import { components } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import { isRelay } from './signIns';

/**
 * The account's address, or null. The sign-in link's address first (the one they typed for us), else the one Apple or
 * Google verified at sign-in: those accounts have no other. Apple's forwarding address delivers too, once our sending
 * domain is registered with Apple (docs/LAUNCH.md); a real one is preferred.
 */
export async function mailOf(ctx: QueryCtx, userId: Id<'users'>): Promise<string | null> {
  const primary = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId });
  if (primary) return primary;
  const rows = await ctx.db
    .query('signIns')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(5);
  return rows.find((r) => r.email && !isRelay(r.email))?.email ?? rows.find((r) => r.email)?.email ?? null;
}
