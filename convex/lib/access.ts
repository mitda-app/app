// Who may do what in the venue dashboard (docs/tech/MANAGE.md). Every manage/admin function starts here;
// the UI only hides things, it never protects them.
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { notifyOrganizer } from './notify.ts';
import { hit } from './rateLimit.ts';
import { roleCovers, type Role } from './roles.ts';
import { post, threadFor } from './thread.ts';
import { asParty, termsBlock } from './terms.ts';
import { HOUR } from './time.ts';
import { demotion, LEVEL_LINE, promotion, trustOf, type Trust } from './trust.ts';

export { roleCovers, ROLES, type Role } from './roles.ts';
export { TRUST_AFTER } from './trust.ts';

type Leveled = Parameters<typeof trustOf>[0];

/** Publishes without review: any level above `new` (lib/trust.ts). */
export function isTrusted(organizer: Leveled) {
  return trustOf(organizer) !== 'new';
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

/**
 * The signed-in account. Throws 'account terms due' for a change (never a read) while it has yet to accept the
 * Nutzungsbedingungen and the notice period is over (docs/tech/LEGAL.md "Consent to changed terms"). `anyway`: what must
 * go on: a team's work, getting home safely, reports, leaving, a deal already secured, and being told.
 */
export async function requireUser(ctx: QueryCtx, anyway = false) {
  const userId = await getAuthUserId(ctx);
  const user = userId ? await ctx.db.get(userId) : null;
  if (!user) throw new ConvexError('not signed in');
  if (user.bannedAt) throw new ConvexError('banned');
  // Only a mutation's ctx has a scheduler; a query must not read the clock.
  if (!anyway && !user.isAdmin && 'scheduler' in ctx && termsBlock(asParty(user), Date.now())) throw new ConvexError('account terms due');
  return user;
}

export async function requireAdmin(ctx: QueryCtx) {
  const user = await requireUser(ctx);
  if (!user.isAdmin) throw new ConvexError('forbidden');
  return user;
}

/**
 * The caller's access to an organizer. Admins pass as owner ("act as venue"); `asAdmin` marks that for the audit log.
 * Throws 'forbidden' for non-members, too-low roles and suspended organizers (admins still get in), and 'terms due' for
 * a change (never a read) while the venue has yet to accept its Partnerbedingungen, whatever build asks. What staff may
 * do goes on. `anyway`: accepting them, and hearing about them.
 */
export async function requireRole(ctx: QueryCtx, organizerId: Id<'organizers'>, need: Role, anyway = false) {
  const user = await requireUser(ctx, true);
  const organizer = await ctx.db.get(organizerId);
  if (!organizer) throw new ConvexError('forbidden');
  const membership = await membershipOf(ctx, user._id, organizerId);
  if (membership && roleCovers(membership.role, need) && organizer.status === 'active') {
    // Only a mutation's ctx has a scheduler; a query must not read the clock.
    if (!anyway && need !== 'staff' && !user.isAdmin && 'scheduler' in ctx && termsBlock(organizer, Date.now())) throw new ConvexError('terms due');
    return { user, organizer, role: membership.role, asAdmin: false };
  }
  if (user.isAdmin) return { user, organizer, role: 'owner' as Role, asAdmin: true };
  throw new ConvexError('forbidden');
}

/** Manager access (or `need`) to an organizer whose id arrived from a URL: a malformed id is the same as a foreign one. */
export async function gateManager(ctx: QueryCtx, organizerId: string, need: Role = 'manager') {
  const id = ctx.db.normalizeId('organizers', organizerId);
  if (!id) throw new ConvexError('forbidden');
  return requireRole(ctx, id, need);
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
 * Review rule for a new or edited event/deal/series: venues at level `new` wait, everyone else publishes at once.
 * True = save the item as draft with review 'pending'.
 */
export function needsReview(access: { organizer: Leveled; asAdmin: boolean }) {
  return !access.asAdmin && trustOf(access.organizer) === 'new';
}

/** A save that goes live at once but lands in the inbox's `look` lane: level `trusted`, not an admin. */
export function marksUnseen(access: { organizer: Leveled; asAdmin: boolean }) {
  return !access.asAdmin && trustOf(access.organizer) === 'trusted';
}

/** The venue hears about its new level: a system line in its conversation (quiet: the notice is the ping) and a notice. */
export async function tellLevel(ctx: MutationCtx, organizerId: Id<'organizers'>, level: Trust) {
  await post(ctx, await threadFor(ctx, { organizerId }), { from: 'system', body: LEVEL_LINE[level] }, true);
  await notifyOrganizer(ctx, organizerId, { kind: 'trust.changed', detail: LEVEL_LINE[level] });
}

/** An admin approved one item of this venue: count it toward trust; the approval that reaches the rule is told. */
export async function countApproval(ctx: MutationCtx, organizerId: Id<'organizers'>) {
  const organizer = await ctx.db.get(organizerId);
  if (!organizer) return;
  await ctx.db.patch(organizerId, { approvedCount: organizer.approvedCount + 1 });
  const next = promotion(organizer); // the rule decides: `trust` stays unset
  if (next) await tellLevel(ctx, organizerId, next);
}

/**
 * One level down after an admin hid an item, took one out of the `look` lane or upheld a report (docs/tech/ADMIN.md).
 * Live items stay; only what comes next changes. Never the house organizer; `new` stays `new`.
 */
export async function demote(ctx: MutationCtx, user: Doc<'users'>, organizerId: Id<'organizers'> | undefined, why: string) {
  const organizer = organizerId && (await ctx.db.get(organizerId));
  const next = organizer && demotion(organizer);
  if (!organizer || !next) return;
  await ctx.db.patch(organizer._id, { trust: next });
  await audit(ctx, { user }, 'admin.trust.demote', { organizerId: organizer._id, target: organizer._id, detail: `${trustOf(organizer)}>${next}; ${why}` });
  await tellLevel(ctx, organizer._id, next);
}
