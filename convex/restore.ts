// After a backup was put back (docs/tech/BACKUP.md): a backup holds the tables and pictures, not what the scheduler still
// had to do. This wakes every wait that hangs on one planned run, and drops what a lost run would have deleted.
import type { Infer } from 'convex/values';
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation } from './_generated/server';
import { PENDING_TTL_MS } from './lib/waitlist';
import { FORGET_AFTER } from './requests';

const counts = v.record(v.string(), v.number());

/**
 * Run once, by `restore` (backup/Dockerfile). Twice does no harm: each run looks for itself whether anything is due.
 * What crons do comes by itself; pushes and mails that were on their way that second are gone.
 * shortcut: one transaction over whole tables, page it when events pass some 10,000 rows.
 */
export const rearm = internalMutation({
  args: {},
  returns: counts,
  handler: async (ctx) => {
    const now = Date.now();
    const soon = (at: number) => Math.max(at, now);
    const done: Infer<typeof counts> = {};
    const did = async (what: string, work: Promise<unknown>) => {
      await work;
      done[what] = (done[what] ?? 0) + 1;
    };

    for await (const e of ctx.db.query('events')) {
      if (e.status === 'draft' && e.publishAt !== undefined) await did('publish', ctx.scheduler.runAt(soon(e.publishAt), internal.manage.publishDue, { table: 'events', id: e._id }));
      if (e.changeKnown) await did('eventChanged', ctx.scheduler.runAfter(0, internal.changes.flush, { eventId: e._id }));
    }
    for await (const d of ctx.db.query('deals')) {
      if (d.status === 'draft' && d.publishAt !== undefined) await did('publish', ctx.scheduler.runAt(soon(d.publishAt), internal.manage.publishDue, { table: 'deals', id: d._id }));
      if (d.status === 'paused' && d.resumeAt !== undefined) await did('resume', ctx.scheduler.runAt(soon(d.resumeAt), internal.manage.resumeDeal, { dealId: d._id }));
    }
    for await (const a of ctx.db.query('announcements'))
      if (a.status === 'published' && a.push && !a.pushedAt) await did('announcement', ctx.scheduler.runAt(soon(a.startsAt), internal.announcements.send, { id: a._id, cursor: null }));
    for await (const n of ctx.db.query('followNews')) await did('followNews', ctx.scheduler.runAt(soon(n.at ?? now), internal.follows.flush, { source: n.source }));
    for await (const r of ctx.db.query('homeReminders')) await did('homeReminder', ctx.scheduler.runAfter(0, internal.homeReminders.rearm, { id: r._id }));
    for await (const d of ctx.db.query('placeDrafts'))
      if (d.reading !== undefined) await did('placeDraft', ctx.scheduler.runAfter(0, internal.draftPage.put, { placeId: d.placeId, at: d.at, done: true }));
    if (await ctx.db.query('purged').withIndex('by_swept', (q) => q.eq('swept', undefined)).first()) await did('sweep', ctx.scheduler.runAfter(0, internal.purge.sweep, {}));

    // Promised to be gone after a while (privacy text): at their old moment, or now.
    for await (const w of ctx.db.query('waitlist'))
      if (!w.confirmedAt) await did('waitlist', ctx.scheduler.runAt(soon(w._creationTime + PENDING_TTL_MS), internal.waitlist.expire, { id: w._id }));
    for await (const r of ctx.db.query('requests').withIndex('by_status', (q) => q.eq('status', 'rejected')))
      if (!r.userId) await did('request', ctx.scheduler.runAt(soon((r.reviewedAt ?? r._creationTime) + FORGET_AFTER), internal.requests.forget, { id: r._id }));
    // Keys to sign in with that live for minutes: whoever still waits asks for a new one.
    for (const table of ['loginCodes', 'googleNonces', 'linkIntents', 'databaseKeys'] as const) for await (const row of ctx.db.query(table)) await did(table, ctx.db.delete(row._id));
    return done;
  },
});
