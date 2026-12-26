// Members and invite links of an organizer (docs/tech/MANAGE.md "Team invite").
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { audit, authUserId, membershipOf, requireAdmin, requireRole, requireUser, roleCovers } from './lib/access';
import { mailOf } from './lib/address';
import { env } from './lib/env';
import { newestText } from './lib/legal';
import { isEmail } from './lib/loginCode';
import { seatAskedMail, teamInviteMail } from './lib/mail';
import { langOf } from './lib/notify';
import { hit } from './lib/rateLimit';
import { mailTo } from './lib/send';
import { INVITE_TTL, isLastOwner } from './lib/team';
import { FIRST } from './lib/terms';
import { HOUR } from './lib/time';
import { isToken, newToken } from './lib/token';
import { role } from './schema';

const MAX_OPEN_INVITES = 10;

// shortcut: reads at most 200 rows per organizer; paginate when a venue team or its invite history gets near that.
const membersOf = (ctx: QueryCtx, organizerId: Id<'organizers'>) =>
  ctx.db
    .query('memberships')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .take(200);

export const openInvites = async (ctx: QueryCtx, organizerId: Id<'organizers'>, now: number) => {
  const invites = await ctx.db
    .query('invites')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .order('desc')
    .take(200);
  return invites.filter((invite) => !invite.usedBy && invite.expiresAt > now);
};

const inviteByToken = (ctx: QueryCtx, token: string) =>
  isToken(token)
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
    const token = newToken();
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

/**
 * An admin's invite: mailed to `email` when there is one, and always returned as a link. `replaces`: for a member who
 * can't get into their account any more. Whoever accepts, signed in however they like, takes that seat and its role; the
 * old account keeps its own plans and loses the Place. We can't attach a Google or Apple account from here: only a
 * sign-in proves whose it is. The old account's address hears of it, so nobody loses a seat to a stranger unnoticed.
 */
export const adminInvite = mutation({
  args: { organizerId: v.id('organizers'), role, email: v.optional(v.string()), replaces: v.optional(v.id('memberships')) },
  handler: async (ctx, { organizerId, email: typed, replaces, ...args }) => {
    const user = await requireAdmin(ctx);
    const organizer = await ctx.db.get(organizerId);
    if (!organizer) throw new ConvexError('no organizer');
    const email = typed?.trim();
    if (email && !isEmail(email)) throw new ConvexError('bad email');
    const seat = replaces ? await ctx.db.get(replaces) : null;
    if (replaces && seat?.organizerId !== organizerId) throw new ConvexError('no user');
    const now = Date.now();
    const open = await openInvites(ctx, organizerId, now);
    if (open.length >= MAX_OPEN_INVITES) throw new ConvexError('too many invites');
    const token = newToken();
    const as = seat?.role ?? args.role;
    const id = await ctx.db.insert('invites', { token, organizerId, role: as, createdBy: user._id, expiresAt: now + INVITE_TTL, replaces });
    if (email) {
      const { subject, mail } = teamInviteMail(organizer.name, `${env.SITE_URL}/invite/${token}`, 'de', !!seat); // nobody we know yet: German (lib/mail.ts)
      await mailTo(ctx, 'team', email, subject, mail);
    }
    const old = seat && (await mailOf(ctx, seat.userId));
    if (old && old.toLowerCase() !== email?.toLowerCase()) {
      const { subject, mail } = seatAskedMail(organizer.name, langOf((await ctx.db.get(seat.userId))?.lang));
      await mailTo(ctx, 'team', old, subject, mail);
    }
    await audit(ctx, { user, asAdmin: true }, seat ? 'admin.team.move' : 'invite.create', { organizerId, target: id, detail: as });
    return { token };
  },
});

/** An admin puts an account we already have on the team, without a link. A member's role is changed with `setRole`. */
export const adminAdd = mutation({
  args: { organizerId: v.id('organizers'), userId: v.id('users'), role },
  handler: async (ctx, { organizerId, userId, role: as }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(organizerId))) throw new ConvexError('no organizer');
    const target = await ctx.db.get(userId);
    if (!target) throw new ConvexError('no user');
    if (target.bannedAt) throw new ConvexError('bad status');
    if (await membershipOf(ctx, userId, organizerId)) throw new ConvexError('exists member');
    const id = await ctx.db.insert('memberships', { organizerId, userId, role: as });
    await audit(ctx, { user, asAdmin: true }, 'admin.team.add', { organizerId, target: id, detail: as });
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
    const userId = await authUserId(ctx);
    const mine = userId ? await membershipOf(ctx, userId, row.organizerId) : null;
    const gone = row.replaces && !(await ctx.db.get(row.replaces)); // the seat it was for is not there any more
    // Someone on the team already can still take over another seat; the seat's own account has nothing to take.
    const settled = mine && (!row.replaces || row.usedBy || mine._id === row.replaces);
    const state = settled ? 'member' : row.usedBy ? 'used' : row.expiresAt <= now || gone ? 'expired' : 'open';
    return { organizerName: organizer.name, role: row.role, state: state as 'open' | 'used' | 'expired' | 'member' };
  },
});

export const acceptInvite = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const user = await requireUser(ctx);
    await hit(ctx, 'invite:' + user._id, 10, HOUR);
    const row = await inviteByToken(ctx, token);
    if (!row || row.usedBy || row.expiresAt <= Date.now()) throw new ConvexError('invite invalid');
    // An invite dies with its creator's ownership, so a removed or demoted owner can't keep a way back in.
    const [creator, creatorUser, mine] = await Promise.all([
      membershipOf(ctx, row.createdBy, row.organizerId),
      ctx.db.get(row.createdBy),
      membershipOf(ctx, user._id, row.organizerId),
    ]);
    if (creatorUser?.bannedAt || (creator?.role !== 'owner' && !creatorUser?.isAdmin)) throw new ConvexError('invite invalid');
    const seat = row.replaces ? await ctx.db.get(row.replaces) : null;
    if (row.replaces && !seat) throw new ConvexError('invite invalid'); // removed in the meantime: the link gives nothing back
    // The account the seat is moving away from found its way in after all: nothing to move, the link stays unused.
    if (seat && seat._id === mine?._id) return { organizerId: row.organizerId };
    const role = seat?.role ?? row.role; // the seat as it is now
    // Already a member: an invite never lowers a role.
    if (mine && !roleCovers(mine.role, role)) await ctx.db.patch(mine._id, { role });
    const membershipId = mine?._id ?? (await ctx.db.insert('memberships', { userId: user._id, organizerId: row.organizerId, role }));
    if (seat) await ctx.db.delete(seat._id);
    await ctx.db.patch(row._id, { usedBy: user._id });
    await audit(ctx, { user }, seat ? 'team.move' : 'team.join', { organizerId: row.organizerId, target: membershipId, detail: role });
    return { organizerId: row.organizerId };
  },
});

/** An owner accepts the newest Partnerbedingungen for the venue (docs/tech/LEGAL.md "Accepting the terms"). Admins can't do it for them. */
export const acceptTerms = mutation({
  args: { organizerId: v.id('organizers'), version: v.optional(v.string()) }, // the version the app showed; a build that names none shows the first
  handler: async (ctx, { organizerId, version = FIRST.version }) => {
    // Published in the meantime: nobody says yes to a text they were not shown.
    if (version !== (await newestText(ctx, 'partners')).version) throw new ConvexError('terms outdated');
    const access = await requireRole(ctx, organizerId, 'owner', true);
    if (access.asAdmin) throw new ConvexError('forbidden');
    await ctx.db.patch(organizerId, { terms: { version, at: Date.now(), by: access.user._id } });
    await audit(ctx, access, 'team.acceptTerms', { organizerId, target: organizerId, detail: version });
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
    const user = await requireUser(ctx, true);
    const all = await membersOf(ctx, organizerId);
    const target = all.find((m) => m._id === membershipId);
    const access = target?.userId === user._id ? { user } : await requireRole(ctx, organizerId, 'owner');
    if (!target) throw new ConvexError('forbidden');
    if (isLastOwner(all, membershipId)) throw new ConvexError('last owner');
    await ctx.db.delete(membershipId);
    await audit(ctx, access, 'team.remove', { organizerId, target: membershipId, detail: target.userId });
  },
});
