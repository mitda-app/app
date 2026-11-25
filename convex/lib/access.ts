// Who may do what in the venue dashboard (docs/tech/MANAGE.md). Every manage/admin function starts here;
// the UI only hides things, it never protects them.
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

export type Role = Doc<'memberships'>['role'];
const RANK: Record<Role, number> = { staff: 1, manager: 2, owner: 3 };

/** Pure: does `have` cover `need`? owner > manager > staff. */
export function roleCovers(have: Role, need: Role) {
  return RANK[have] >= RANK[need];
}

/** Items of a new venue are reviewed until this many were approved. */
export const TRUST_AFTER = 3;
export function isTrusted(organizer: Pick<Doc<'organizers'>, 'approvedCount'>) {
  return organizer.approvedCount >= TRUST_AFTER;
}

export async function requireUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  const user = userId ? await ctx.db.get(userId) : null;
  if (!user) throw new ConvexError('not signed in');
  return user;
}

export async function requireAdmin(ctx: QueryCtx) {
  const user = await requireUser(ctx);
  if (!user.isAdmin) throw new ConvexError('forbidden');
  return user;
}

/**
 * The caller's access to an organizer. Admins pass as owner ("act as venue"); `asAdmin` marks that for the audit log.
 * Throws 'forbidden' for non-members, too-low roles and suspended organizers (admins still get in).
 */
export async function requireRole(ctx: QueryCtx, organizerId: Id<'organizers'>, need: Role) {
  const user = await requireUser(ctx);
  const organizer = await ctx.db.get(organizerId);
  if (!organizer) throw new ConvexError('forbidden');
  const membership = await ctx.db
    .query('memberships')
    .withIndex('by_user', (q) => q.eq('userId', user._id))
    .filter((q) => q.eq(q.field('organizerId'), organizerId))
    .first();
  if (membership && roleCovers(membership.role, need) && organizer.status === 'active') {
    return { user, organizer, role: membership.role, asAdmin: false };
  }
  if (user.isAdmin) return { user, organizer, role: 'owner' as Role, asAdmin: true };
  throw new ConvexError('forbidden');
}

/** One audit row. Call it in every mutation that changes venue or admin data. */
export function audit(
  ctx: MutationCtx,
  who: { user: Doc<'users'>; asAdmin?: boolean },
  action: string,
  rest: { organizerId?: Id<'organizers'>; target?: string; detail?: string } = {},
) {
  return ctx.db.insert('auditLog', { actorId: who.user._id, asAdmin: who.asAdmin ?? false, action, ...rest });
}

/**
 * Review rule for a new event/deal/series: trusted venues and admins publish at once, others wait.
 * True = save the item as draft with review 'pending'.
 */
export function needsReview(access: { organizer: Doc<'organizers'>; asAdmin: boolean }) {
  return !access.asAdmin && !isTrusted(access.organizer);
}

/** An admin approved one item of this venue: count it toward trust. */
export async function countApproval(ctx: MutationCtx, organizerId: Id<'organizers'>) {
  const organizer = await ctx.db.get(organizerId);
  if (organizer) await ctx.db.patch(organizerId, { approvedCount: organizer.approvedCount + 1 });
}
