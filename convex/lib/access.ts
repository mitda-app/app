// Who may do what in the venue dashboard (docs/tech/MANAGE.md). Every manage/admin function starts here;
// the UI only hides things, it never protects them.
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { hit } from './rateLimit.ts';
import { HOUR } from './time.ts';

import { roleCovers, type Role } from './roles.ts';

export { roleCovers, ROLES, type Role } from './roles.ts';

/** Items of a new venue are reviewed until this many were approved. */
export const TRUST_AFTER = 3;
/** `trusted` is the admin's override, in both directions; unset = the approvedCount rule. */
export function isTrusted(organizer: Pick<Doc<'organizers'>, 'approvedCount' | 'trusted'>) {
  return organizer.trusted ?? organizer.approvedCount >= TRUST_AFTER;
}

/** Pure: a place without an organizer, or of the house organizer ("mitda Redaktion"), can be claimed. */
export function isClaimable(organizerId: string | undefined, organizer: { isHouse?: boolean } | null) {
  return !organizerId || organizer?.isHouse === true;
}

export async function claimable(ctx: QueryCtx, place: Pick<Doc<'places'>, 'organizerId'>) {
  return isClaimable(place.organizerId, place.organizerId ? await ctx.db.get(place.organizerId) : null);
}

export const HOUSE_NAME = 'mitda Redaktion';

/** The city's house organizer: owns curated content, so admins edit it with the venue forms. */
export async function houseOf(ctx: QueryCtx, cityId: Id<'cities'>) {
  // shortcut: reads up to 500 organizers of the city (no index on isHouse); add one past that
  const rows = await ctx.db
    .query('organizers')
    .withIndex('by_city', (q) => q.eq('cityId', cityId))
    .take(500);
  return rows.find((o) => o.isHouse) ?? null;
}

export async function ensureHouse(ctx: MutationCtx, cityId: Id<'cities'>) {
  return (
    (await houseOf(ctx, cityId))?._id ??
    (await ctx.db.insert('organizers', {
      cityId,
      name: HOUSE_NAME,
      contactName: 'mitda',
      contact: '',
      approvedCount: 0,
      status: 'active',
      isHouse: true,
      trusted: true,
    }))
  );
}

/** The signed-in user's document, or null when signed out or banned: a banned account is treated as a guest. */
export async function optionalUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  const user = userId ? await ctx.db.get(userId) : null;
  return user && !user.bannedAt ? user : null;
}

/** The signed-in user's id, or null when signed out or banned. Need the document too? `optionalUser`. */
export async function authUserId(ctx: QueryCtx) {
  return (await optionalUser(ctx))?._id ?? null;
}

/** `userId`'s membership of `organizerId`, or null. */
export function membershipOf(ctx: QueryCtx, userId: Id<'users'>, organizerId: Id<'organizers'>) {
  return ctx.db
    .query('memberships')
    .withIndex('by_user', (q) => q.eq('userId', userId).eq('organizerId', organizerId))
    .first();
}

export async function requireUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  const user = userId ? await ctx.db.get(userId) : null;
  if (!user) throw new ConvexError('not signed in');
  if (user.bannedAt) throw new ConvexError('banned');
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
  const membership = await membershipOf(ctx, user._id, organizerId);
  if (membership && roleCovers(membership.role, need) && organizer.status === 'active') {
    return { user, organizer, role: membership.role, asAdmin: false };
  }
  if (user.isAdmin) return { user, organizer, role: 'owner' as Role, asAdmin: true };
  throw new ConvexError('forbidden');
}

/** Manager access to an organizer whose id arrived from a URL: a malformed id is the same as a foreign one. */
export async function gateManager(ctx: QueryCtx, organizerId: string) {
  const id = ctx.db.normalizeId('organizers', organizerId);
  if (!id) throw new ConvexError('forbidden');
  return requireRole(ctx, id, 'manager');
}

/** One venue account must not be able to flood the admin queue: 30 new events, deals or series an hour. */
export const limitCreates = (ctx: MutationCtx, access: Awaited<ReturnType<typeof requireRole>>) =>
  access.asAdmin ? undefined : hit(ctx, 'create:' + access.organizer._id, 30, HOUR);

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
