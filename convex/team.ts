// Members and invite links of an organizer (docs/tech/MANAGE.md "Team invite").
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { audit, requireRole, requireUser, roleCovers } from './lib/access';
import { newShareToken } from './lib/plan';
import { hit } from './lib/rateLimit';
import { isLastOwner } from './lib/team';
import { role } from './schema';

const INVITE_TTL = 7 * 24 * 3600_000;
const MAX_OPEN_INVITES = 10;
const TOKEN = /^[\w-]{22}$/; // shape of newShareToken()

// shortcut: reads at most 200 rows per organizer; paginate when a venue team or its invite history gets near that.
const membersOf = (ctx: QueryCtx, organizerId: Id<'organizers'>) =>
  ctx.db
    .query('memberships')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .take(200);

const openInvites = async (ctx: QueryCtx, organizerId: Id<'organizers'>, now: number) => {
  const invites = await ctx.db
    .query('invites')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .order('desc')
    .take(200);
  return invites.filter((invite) => !invite.usedBy && invite.expiresAt > now);
};

const inviteByToken = (ctx: QueryCtx, token: string) =>
  TOKEN.test(token)
    ? ctx.db
        .query('invites')
        .withIndex('by_token', (q) => q.eq('token', token))
        .unique()
    : null;

export const members = query({
  // `now` comes from the client so the query stays cacheable (as in convex/places.ts).
  args: { organizerId: v.id('organizers'), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const access = await requireRole(ctx, organizerId, 'manager');
    const rows = await membersOf(ctx, organizerId);
    const users = await Promise.all(rows.map((m) => ctx.db.get(m.userId)));
    return {
      myRole: access.role, // 'owner' for an admin acting as the venue
      members: rows.map((m, i) => ({
        membershipId: m._id,
        userId: m.userId,
        name: users[i]?.name ?? null,
        role: m.role,
        isMe: m.userId === access.user._id,
      })),
      // Invite tokens grant roles, so only owners see them.
      invites: roleCovers(access.role, 'owner')
        ? (await openInvites(ctx, organizerId, now)).map((invite) => ({
            id: invite._id,
            role: invite.role,
            expiresAt: invite.expiresAt,
            token: invite.token,
          }))
        : [],
    };
  },
});

export const createInvite = mutation({
  args: { organizerId: v.id('organizers'), role },
  handler: async (ctx, args) => {
    const access = await requireRole(ctx, args.organizerId, 'owner');
    const now = Date.now();
    if ((await openInvites(ctx, args.organizerId, now)).length >= MAX_OPEN_INVITES) {
      throw new ConvexError('too many invites');
    }
    const token = newShareToken();
    const id = await ctx.db.insert('invites', {
      token,
      organizerId: args.organizerId,
      role: args.role,
      createdBy: access.user._id,
      expiresAt: now + INVITE_TTL,
    });
    await audit(ctx, access, 'invite.create', { organizerId: args.organizerId, target: id, detail: args.role });
    return { token };
  },
});

export const revokeInvite = mutation({
  args: { organizerId: v.id('organizers'), inviteId: v.id('invites') },
  handler: async (ctx, { organizerId, inviteId }) => {
    const access = await requireRole(ctx, organizerId, 'owner');
    const invite = await ctx.db.get(inviteId);
    if (invite?.organizerId !== organizerId) throw new ConvexError('forbidden');
    await ctx.db.delete(inviteId);
    await audit(ctx, access, 'invite.revoke', { organizerId, target: inviteId });
  },
});

/** Invite landing page. Public: returns only the venue name, the role and the state. */
export const invite = query({
  args: { token: v.string(), now: v.number() },
  handler: async (ctx, { token, now }) => {
    const row = await inviteByToken(ctx, token);
    const organizer = row && (await ctx.db.get(row.organizerId));
    if (!row || !organizer) return null;
    const userId = await getAuthUserId(ctx);
    const mine = userId
      ? await ctx.db
          .query('memberships')
          .withIndex('by_user', (q) => q.eq('userId', userId))
          .filter((q) => q.eq(q.field('organizerId'), row.organizerId))
          .first()
      : null;
    const state = mine ? 'member' : row.usedBy ? 'used' : row.expiresAt <= now ? 'expired' : 'open';
    return { organizerName: organizer.name, role: row.role, state: state as 'open' | 'used' | 'expired' | 'member' };
  },
});

export const acceptInvite = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const user = await requireUser(ctx);
    await hit(ctx, 'invite:' + user._id, 10, 3600_000);
    const row = await inviteByToken(ctx, token);
    if (!row || row.usedBy || row.expiresAt <= Date.now()) throw new ConvexError('invite invalid');
    // An invite dies with its creator's ownership, so a removed or demoted owner can't keep a way back in.
    const creator = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', row.createdBy))
      .filter((q) => q.eq(q.field('organizerId'), row.organizerId))
      .first();
    if (creator?.role !== 'owner' && !(await ctx.db.get(row.createdBy))?.isAdmin) throw new ConvexError('invite invalid');
    const mine = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .filter((q) => q.eq(q.field('organizerId'), row.organizerId))
      .first();
    // Already a member: an invite never lowers a role.
    if (mine && !roleCovers(mine.role, row.role)) await ctx.db.patch(mine._id, { role: row.role });
    const membershipId =
      mine?._id ?? (await ctx.db.insert('memberships', { userId: user._id, organizerId: row.organizerId, role: row.role }));
    await ctx.db.patch(row._id, { usedBy: user._id });
    await audit(ctx, { user }, 'team.join', { organizerId: row.organizerId, target: membershipId, detail: row.role });
    return { organizerId: row.organizerId };
  },
});

export const setRole = mutation({
  args: { organizerId: v.id('organizers'), membershipId: v.id('memberships'), role },
  handler: async (ctx, args) => {
    const access = await requireRole(ctx, args.organizerId, 'owner');
    const all = await membersOf(ctx, args.organizerId);
    if (!all.some((m) => m._id === args.membershipId)) throw new ConvexError('forbidden');
    if (args.role !== 'owner' && isLastOwner(all, args.membershipId)) throw new ConvexError('last owner');
    await ctx.db.patch(args.membershipId, { role: args.role });
    await audit(ctx, access, 'team.setRole', { organizerId: args.organizerId, target: args.membershipId, detail: args.role });
  },
});

/** Owners remove anyone; every member may remove themselves ("leave"), also from a suspended organizer. */
export const removeMember = mutation({
  args: { organizerId: v.id('organizers'), membershipId: v.id('memberships') },
  handler: async (ctx, { organizerId, membershipId }) => {
    const user = await requireUser(ctx);
    const all = await membersOf(ctx, organizerId);
    const target = all.find((m) => m._id === membershipId);
    const access = target?.userId === user._id ? { user } : await requireRole(ctx, organizerId, 'owner');
    if (!target) throw new ConvexError('forbidden');
    if (isLastOwner(all, membershipId)) throw new ConvexError('last owner');
    await ctx.db.delete(membershipId);
    await audit(ctx, access, 'team.remove', { organizerId, target: membershipId, detail: target.userId });
  },
});
