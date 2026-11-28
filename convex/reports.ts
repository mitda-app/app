// "Stimmt was nicht?" (docs/tech/LEGAL.md#reports): anyone reports a wrong or problematic event or place.
// Reports wait for an admin; nothing is hidden automatically.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, requireAdmin, requireRole } from './lib/access';
import { env } from './lib/env';
import { render } from './lib/mail';
import { hit, ipHash, tryHit } from './lib/rateLimit';
import { checkReport, NO_HOURS, venueSees } from './lib/report';

const DAY = 86_400_000;
const KEEP_CLOSED = 183 * DAY; // 6 months
const kind = v.union(v.literal('event'), v.literal('place'));

async function targetOf(ctx: QueryCtx, r: { kind: 'event' | 'place'; targetId: string }) {
  const id = ctx.db.normalizeId(r.kind === 'event' ? 'events' : 'places', r.targetId);
  const doc = id ? await ctx.db.get(id) : null;
  return doc && { title: 'title' in doc ? doc.title : doc.name, organizerId: doc.organizerId };
}

const openReports = (ctx: QueryCtx) =>
  ctx.db
    .query('reports')
    .withIndex('by_status', (q) => q.eq('status', 'open'))
    .order('desc')
    .take(200);

/** No account needed. Called by POST /report (convex/http.ts), which sees the IP: 5 a day per account, or per IP hash when signed out. */
export const send = internalMutation({
  args: { kind, id: v.string(), reason: v.string(), note: v.optional(v.string()), email: v.optional(v.string()), ipHash: v.string(), userId: v.optional(v.id('users')) },
  handler: async (ctx, args) => {
    // A banned account reports as a guest (lib/access.ts authUserId).
    const userId = args.userId && !(await ctx.db.get(args.userId))?.bannedAt ? args.userId : undefined;
    // One open missing-hours notice per place is enough; repeats don't spend the reporter's daily five.
    // shortcut: scans the newest 200 open reports, add a by_target index if the queue grows past that.
    if (args.reason === NO_HOURS && (await openReports(ctx)).some((r) => r.reason === NO_HOURS && r.targetId === args.id)) return;
    await hit(ctx, `flag:${userId ?? args.ipHash}`, 5, DAY);
    const { note, email } = checkReport(args);
    const target = await targetOf(ctx, { kind: args.kind, targetId: args.id });
    if (!target) throw new ConvexError('not found');
    await ctx.db.insert('reports', { kind: args.kind, targetId: args.id, reason: args.reason, note, email, userId: userId ?? undefined, status: 'open' });
    // DSA Art. 16(4): confirm receipt. Without a mail key the report still counts. The note isn't quoted: the address is unverified.
    // At most 3 confirmations a day per address (salted hash, no raw address in the counter): the address is anyone's.
    if (email && env.RESEND_API_KEY && (await tryHit(ctx, `flagMail:${await ipHash(email.toLowerCase(), env.IP_HASH_SALT)}`, 3, DAY))) {
      await ctx.scheduler.runAfter(0, internal.email.deliver, {
        apiKey: env.RESEND_API_KEY,
        from: env.AUTH_EMAIL_FROM,
        to: [email],
        subject: 'Deine Meldung ist angekommen',
        ...render({
          preheader: `Zu „${target.title}“. Wir schauen es uns an und melden uns.`,
          title: 'Danke. Ist angekommen.',
          lines: [
            `Deine Meldung zu „${target.title}“ liegt jetzt bei uns. Ein Mensch schaut sie sich an, nichts wird automatisch entschieden.`,
            'Was wir entschieden haben, schreiben wir dir an diese Adresse.',
          ],
          after: ['Dir ist noch was eingefallen? Antworte einfach auf diese Mail.'],
          footer: 'Du hast nichts gemeldet? Dann ignorier die Mail einfach. Jemand hat deine Adresse ins Meldeformular getippt.',
        }),
        attempt: 0,
        maxAttempts: 3,
        backoffMs: 30_000,
      });
    }
  },
});

/** Admin queue: every open report, newest first. */
export const open = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return Promise.all(
      (await openReports(ctx)).map(async (r) => ({
        _id: r._id,
        _creationTime: r._creationTime,
        kind: r.kind,
        targetId: r.targetId,
        title: (await targetOf(ctx, r))?.title ?? null,
        reason: r.reason,
        note: r.note ?? null,
        email: r.email ?? null,
      })),
    );
  },
});

/** A venue's open reports about its own places and events: no DSA notices, and nothing about who reported. */
export const forOrganizer = query({
  args: { organizerId: v.id('organizers') },
  handler: async (ctx, { organizerId }) => {
    // Never throws: the list sits on a page that has other content.
    if (!(await requireRole(ctx, organizerId, 'manager').catch(() => null))) return [];
    // shortcut: filters the newest 200 open reports in memory; store organizerId on the report with an index when the queue outgrows that.
    const rows = await Promise.all((await openReports(ctx)).filter((r) => venueSees(r.reason)).map(async (r) => ({ r, target: await targetOf(ctx, r) })));
    return rows
      .filter(({ target }) => target?.organizerId === organizerId)
      .map(({ r, target }) => ({ _id: r._id, _creationTime: r._creationTime, kind: r.kind, targetId: r.targetId, title: target!.title, reason: r.reason, note: r.note ?? null }));
  },
});

/** "Erledigt": closes the report and drops the email (it was only there for the confirmation and the answer). */
export const resolve = mutation({
  args: { id: v.id('reports') },
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const report = await ctx.db.get(id);
    if (!report) throw new ConvexError('not found');
    if (report.status !== 'open') throw new ConvexError('not pending');
    await ctx.db.patch(id, { status: 'done', resolvedBy: user._id, resolvedAt: Date.now(), email: undefined });
    await audit(ctx, { user }, 'admin.report.resolve', { target: report.targetId, detail: report.reason });
  },
});

/** Account deletion: the reports stay, the link to the person goes. */
export async function removeUserReports(ctx: MutationCtx, userId: Id<'users'>) {
  // shortcut: 500 reports per person; the rate limit allows 5 a day.
  const mine: Doc<'reports'>[] = await ctx.db
    .query('reports')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(500);
  await Promise.all(mine.map((r) => ctx.db.patch(r._id, { userId: undefined, email: undefined })));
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
