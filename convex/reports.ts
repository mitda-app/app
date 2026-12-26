// "Stimmt was nicht?" (docs/tech/LEGAL.md#reports): anyone reports a wrong or problematic event or place, or an invitation.
// Reports wait for an admin; nothing is hidden automatically.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, demote, requireAdmin, requireRole } from './lib/access';
import { claimKey, clearClaim } from './lib/inbox';
import { normalEmail } from './lib/loginCode';
import { noteReport } from './lib/note';
import { hit, saltedHash, tryHit } from './lib/rateLimit';
import { checkReport, decisionMail, NO_HOURS, OUTCOMES, REASON_MAX, venueSees } from './lib/report';
import { reportReceiptMail } from './lib/mail';
import { langOf } from './lib/notify';
import { mailTo } from './lib/send';
import { firstName } from './lib/social';
import { CITY_TZ, DAY, deDate } from './lib/time';
import { isToken } from './lib/token';
const KEEP_CLOSED = 183 * DAY; // 6 months
const kind = v.union(v.literal('event'), v.literal('place'), v.literal('gathering'));

async function targetOf(ctx: QueryCtx, r: { kind: Doc<'reports'>['kind']; targetId: string; context?: string }) {
  // A round or invitation report names no venue (never in `forOrganizer`); its title is what it was when it was reported.
  if (r.kind === 'round') return { title: r.context ?? 'Offene Runde', organizerId: undefined };
  if (r.kind === 'gathering') return { title: r.context ?? 'Einladung', organizerId: undefined };
  const id = ctx.db.normalizeId(r.kind === 'event' ? 'events' : 'places', r.targetId);
  const doc = id ? await ctx.db.get(id) : null;
  return doc && { title: 'title' in doc ? doc.title : doc.name, organizerId: doc.organizerId };
}

/** The admin's view of a round report: the person reported (to ban), the reporter, and the round while it lasts (to close). */
async function roundReport(ctx: QueryCtx, r: Doc<'reports'>) {
  const roundId = ctx.db.normalizeId('rounds', r.targetId);
  const [about, by, round] = await Promise.all([
    r.aboutId ? ctx.db.get(r.aboutId) : null,
    r.userId ? ctx.db.get(r.userId) : null,
    roundId ? ctx.db.get(roundId) : null,
  ]);
  return {
    aboutId: about?._id ?? null,
    aboutName: about?.name?.trim() || null,
    aboutBanned: !!about?.bannedAt,
    byName: by?.name?.trim() || null,
    roundId: round?._id ?? null,
    eventId: round?.eventId ?? null,
  };
}

/** The admin's view of an invitation report: its page while it lasts (to read, to call off) and its host (to ban). */
async function gatheringReport(ctx: QueryCtx, r: Doc<'reports'>) {
  const id = ctx.db.normalizeId('gatherings', r.targetId);
  const [g, host, by] = await Promise.all([id ? ctx.db.get(id) : null, r.aboutId ? ctx.db.get(r.aboutId) : null, r.userId ? ctx.db.get(r.userId) : null]);
  return {
    gatheringId: g?._id ?? null,
    token: g?.shareToken ?? null,
    open: g?.status === 'open',
    aboutId: host?._id ?? null, // null: the host had no account, or deleted it
    aboutName: host?.name?.trim() || null,
    aboutBanned: !!host?.bannedAt,
    byName: by?.name?.trim() || null,
  };
}

/** What an invitation was when it was reported, for the queue: it may change or go before an admin reads it. */
async function gatheringContext(ctx: QueryCtx, g: Doc<'gatherings'>) {
  const tz = (await ctx.db.get(g.cityId))?.timezone ?? CITY_TZ;
  const host = g.hostName || firstName(g.hostId && (await ctx.db.get(g.hostId))?.name) || '?';
  return [g.title, deDate(g.startsAt, tz), `von ${host}`, g.where.kind === 'spot' && g.where.label, g.note && `„${g.note}“`].filter(Boolean).join(' · ');
}

/** The newest 200 open reports (the inbox's `report` lane). */
export const openReports = (ctx: QueryCtx) =>
  ctx.db
    .query('reports')
    .withIndex('by_status', (q) => q.eq('status', 'open'))
    .order('desc')
    .take(200);

/**
 * No account needed. Called by POST /report (convex/http.ts), which sees the IP: 5 a day per account, or per IP hash when
 * signed out. An invitation comes as its share token (all its guests have), and is stored by id with what it said.
 */
export const send = internalMutation({
  args: {
    kind,
    id: v.string(),
    reason: v.string(),
    note: v.optional(v.string()),
    email: v.optional(v.string()),
    name: v.optional(v.string()), // DSA notices only, as the email
    goodFaith: v.optional(v.boolean()),
    ipHash: v.string(),
    userId: v.optional(v.id('users')),
  },
  handler: async (ctx, args) => {
    // A banned account reports as a guest (lib/access.ts authUserId).
    const userId = args.userId && !(await ctx.db.get(args.userId))?.bannedAt ? args.userId : undefined;
    // One open missing-hours notice per place is enough; repeats don't spend the reporter's daily five.
    // shortcut: scans the newest 200 open reports, add a by_target index if the queue grows past that.
    if (args.reason === NO_HOURS && (await openReports(ctx)).some((r) => r.reason === NO_HOURS && r.targetId === args.id)) return;
    await hit(ctx, `flag:${userId ?? args.ipHash}`, 5, DAY);
    const { note, email, name, goodFaith } = checkReport(args);
    const gathering =
      args.kind === 'gathering' && isToken(args.id)
        ? await ctx.db
            .query('gatherings')
            .withIndex('by_token', (q) => q.eq('shareToken', args.id))
            .unique()
        : null;
    const about = gathering ? { targetId: gathering._id as string, aboutId: gathering.hostId, context: await gatheringContext(ctx, gathering) } : { targetId: args.id };
    const target = args.kind === 'gathering' ? gathering && { title: gathering.title, organizerId: undefined } : await targetOf(ctx, { kind: args.kind, targetId: args.id });
    if (!target) throw new ConvexError('not found');
    await ctx.db.insert('reports', { kind: args.kind, ...about, reason: args.reason, note, email, name, goodFaith, userId: userId ?? undefined, status: 'open', organizerId: target.organizerId });
    // DSA Art. 16(4): confirm receipt. Without a mail key the report still counts. The note isn't quoted: the address is unverified.
    // At most 3 confirmations a day per address (salted hash, no raw address in the counter): the address is anyone's.
    if (email && (await tryHit(ctx, `flagMail:${await saltedHash(normalEmail(email))}`, 3, DAY))) {
      // An account reads its language; an address typed into the form by a guest gets German.
      const receipt = reportReceiptMail(target.title, langOf(userId && (await ctx.db.get(userId))?.lang));
      await mailTo(ctx, 'receipt', email, receipt.subject, receipt.mail, 30_000);
    }
  },
});

/** One open report as admins see it (the `open` list and the inbox card). */
export async function reportOut(ctx: QueryCtx, r: Doc<'reports'>) {
  const target = await targetOf(ctx, r);
  return {
    _id: r._id,
    _creationTime: r._creationTime,
    kind: r.kind,
    targetId: r.targetId,
    title: target?.title ?? null,
    organizerId: target?.organizerId ?? null, // whose item it is now
    reason: r.reason,
    note: r.note ?? null,
    email: r.email ?? null,
    name: r.name ?? null,
    goodFaith: r.goodFaith ?? false, // DSA notices: the form carried the good-faith statement (Art. 16(2)(d))
    // 'round' (convex/rounds.ts report): who it is about, who reported, and whether the round still exists.
    round: r.kind === 'round' ? await roundReport(ctx, r) : null,
    // 'gathering' (an invitation): its page while it lasts and its host.
    gathering: r.kind === 'gathering' ? await gatheringReport(ctx, r) : null,
  };
}

/** Admin queue: every open report, newest first. */
export const open = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return Promise.all((await openReports(ctx)).map((r) => reportOut(ctx, r)));
  },
});

/** A venue's open reports about its own places and events: no DSA notices, and nothing about who reported. */
export const forOrganizer = query({
  args: { organizerId: v.id('organizers') },
  handler: async (ctx, { organizerId }) => {
    // Never throws: the list sits on a page that has other content.
    if (!(await requireRole(ctx, organizerId, 'manager').catch(() => null))) return [];
    const open = await ctx.db
      .query('reports')
      .withIndex('by_organizer_status', (q) => q.eq('organizerId', organizerId).eq('status', 'open'))
      .order('desc')
      .take(200);
    const rows = await Promise.all(open.filter((r) => venueSees(r.reason)).map(async (r) => ({ r, target: await targetOf(ctx, r) })));
    // The item may have moved to another venue since it was reported.
    return rows
      .filter(({ target }) => target?.organizerId === organizerId)
      .map(({ r, target }) => ({ _id: r._id, _creationTime: r._creationTime, kind: r.kind, targetId: r.targetId, title: target!.title, reason: r.reason, note: r.note ?? null }));
  },
});

/**
 * "Erledigt": closes the report and drops the reporter's email and name (they were only there for the confirmation and
 * the answer). `upheld`: the report was right; the venue whose item it is drops a trust level (docs/tech/ADMIN.md).
 * `outcome`: the decision the reporter is mailed first (DSA Art. 16(5)), with the optional `reason`; only a report with
 * an address gets one, and it cannot be closed without: closing deletes the address, so an admin build from before
 * `outcome` gets 'needs outcome' and updates.
 */
export const resolve = mutation({
  args: { id: v.id('reports'), upheld: v.optional(v.boolean()), outcome: v.optional(v.union(...OUTCOMES.map((o) => v.literal(o)))), reason: v.optional(v.string()) },
  handler: async (ctx, { id, upheld, outcome, ...args }) => {
    const user = await requireAdmin(ctx);
    const report = await ctx.db.get(id);
    if (!report) throw new ConvexError('not found');
    if (report.status !== 'open') throw new ConvexError('not pending');
    const reason = args.reason?.trim() || undefined;
    if (reason && reason.length > REASON_MAX) throw new ConvexError('bad reason');
    if (report.email && !outcome) throw new ConvexError('needs outcome');
    if (report.email && outcome) {
      const lang = langOf(report.userId && (await ctx.db.get(report.userId))?.lang);
      const { subject, mail } = decisionMail((await targetOf(ctx, report))?.title, outcome, reason, lang);
      await mailTo(ctx, 'decision', report.email, subject, mail, 30_000);
    }
    await ctx.db.patch(id, { status: 'done', resolvedBy: user._id, resolvedAt: Date.now(), email: undefined, name: undefined });
    await clearClaim(ctx, claimKey('report', id));
    await audit(ctx, { user }, 'admin.report.resolve', { target: report.targetId, detail: [report.reason, upheld && 'upheld', outcome && (report.email ? `mailed: ${outcome}` : outcome)].filter(Boolean).join('; ') });
    // The venue stored with the report: the item may be gone by now (deleted after the report).
    if (upheld) await noteReport(ctx, report, user._id);
    if (upheld) await demote(ctx, user, report.organizerId ?? (await targetOf(ctx, report))?.organizerId, `report ${id}: ${report.reason}`);
  },
});

/** Account deletion: the reports stay, the link to the person goes. */
export async function removeUserReports(ctx: MutationCtx, userId: Id<'users'>) {
  // shortcut: 500 reports per person; the rate limit allows 5 a day.
  const mine: Doc<'reports'>[] = await ctx.db
    .query('reports')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(500);
  await Promise.all(mine.map((r) => ctx.db.patch(r._id, { userId: undefined, email: undefined, name: undefined })));
}

/** Daily (convex/crons.ts): closed reports go after 6 months (GDPR minimisation). */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query('reports')
      .withIndex('by_status', (q) => q.eq('status', 'done').lt('resolvedAt', Date.now() - KEEP_CLOSED))
      .take(100);
    await Promise.all(old.map((r) => ctx.db.delete(r._id)));
    if (old.length === 100) await ctx.scheduler.runAfter(0, internal.reports.cleanup, {});
  },
});

/** Once after deploy: `npx convex run reports:backfillOrganizer`. Open reports from before `organizerId` was stored get it. */
export const backfillOrganizer = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = (await openReports(ctx)).filter((r) => !r.organizerId && r.kind !== 'round' && r.kind !== 'gathering');
    for (const r of old) {
      const organizerId = (await targetOf(ctx, r))?.organizerId;
      if (organizerId) await ctx.db.patch(r._id, { organizerId });
    }
    return old.length;
  },
});
