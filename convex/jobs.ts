// The watch over the background jobs (docs/tech/ERRORS.md "Jobs"): every cron runs through `run`, which notes its last
// success or its error; `check` tells the admins about what stands still, once, and again when it runs.
import { makeFunctionReference } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import crons from './crons';
import { audit, requireAdmin } from './lib/access';
import { isBroken, isJob, JOB_NAMES, JOBS, jobsPush, type JobName } from './lib/jobs';
import { pushTo } from './lib/notify';
import { errorLine } from './lib/serverErrors';
import { HOUR, MIN } from './lib/time';

/** The watch's own row: its last look. Without a fresh one nothing would tell us, so /health answers for it. */
const WATCH = 'watch';
const WATCH_MS = 20 * MIN; // four looks missed

const rowOf = (ctx: QueryCtx, name: string) =>
  ctx.db
    .query('jobRuns')
    .withIndex('by_name', (q) => q.eq('name', name))
    .unique();

async function put(ctx: MutationCtx, name: string, patch: { okAt?: number; error?: string }) {
  const row = await rowOf(ctx, name);
  if (row) await ctx.db.patch(row._id, patch);
  else await ctx.db.insert('jobRuns', { name, okAt: Date.now(), ...patch });
}

/** Runs one cron and notes how it went. `fn`: its function's name, `kind`: which of the two it is (convex/crons.ts `watched`). */
export const run = internalAction({
  args: { name: v.string(), kind: v.union(v.literal('mutation'), v.literal('action')), fn: v.string() },
  returns: v.null(),
  handler: async (ctx, { name, kind, fn }) => {
    try {
      if (kind === 'mutation') await ctx.runMutation(makeFunctionReference<'mutation'>(fn), {});
      else await ctx.runAction(makeFunctionReference<'action'>(fn), {});
    } catch (e) {
      await ctx.runMutation(internal.jobs.note, { name, error: errorLine(e instanceof Error ? e.message : String(e)) || 'Error' });
      throw e;
    }
    await ctx.runMutation(internal.jobs.note, { name });
    return null;
  },
});

/** An admin starts a job that failed or hangs, now instead of at its next turn: exactly the call its cron makes. */
export const again = mutation({
  args: { name: v.string() },
  returns: v.null(),
  handler: async (ctx, { name }) => {
    const user = await requireAdmin(ctx);
    const row = isJob(name) ? await rowOf(ctx, name) : null;
    // Only one that stands still: a second digest or drop beside a good one helps nobody.
    if (!row || !isJob(name) || !(row.error || isBroken(name, row, Date.now()))) throw new ConvexError('not found');
    const [args] = crons.crons[name].args as [{ name: string; kind: 'mutation' | 'action'; fn: string }];
    await ctx.scheduler.runAfter(0, internal.jobs.run, args);
    await audit(ctx, { user, asAdmin: true }, 'admin.job.again', { target: name });
    return null;
  },
});

/** How a run went: `error` unset = well. */
export const note = internalMutation({
  args: { name: v.string(), error: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { name, error }) => {
    await put(ctx, name, error === undefined ? { okAt: Date.now(), error: undefined } : { error });
    return null;
  },
});

/** The backup container's own row (backup/Dockerfile, docs/tech/BACKUP.md): it notes every night here through `note`. */
const BACKUP = 'backup';
const BACKUP_MS = 26 * HOUR; // a night missed

/** Hourly: fails, and so tells us, when the last night brought no backup. The backup itself runs on another server. */
export const backup = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const row = await rowOf(ctx, BACKUP);
    if (!row) throw new Error('no backup yet');
    if (row.error) throw new Error(row.error);
    if (Date.now() - row.okAt > BACKUP_MS) throw new Error('no backup last night');
    return null;
  },
});

/** Every five minutes: one push for the jobs that broke since the last look, one for those that run again. */
export const check = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    const broke: JobName[] = [];
    const back: JobName[] = [];
    for (const name of JOB_NAMES) {
      const row = await rowOf(ctx, name);
      // First seen (a new job, the first deploy): its time counts from here.
      if (!row) await ctx.db.insert('jobRuns', { name, okAt: now });
      else if (isBroken(name, row, now)) {
        if (row.toldAt) continue;
        broke.push(name);
        await ctx.db.patch(row._id, { toldAt: now });
      } else if (row.toldAt) {
        back.push(name);
        await ctx.db.patch(row._id, { toldAt: undefined });
      }
    }
    await put(ctx, WATCH, { okAt: now });
    const pushes = [jobsPush(broke, true), jobsPush(back, false)].filter((p) => p !== null);
    if (!pushes.length) return null;
    if (broke.length) console.warn('jobs', broke.join(', '));
    const admins = await ctx.db
      .query('users')
      .withIndex('by_admin', (q) => q.eq('isAdmin', true))
      .take(50);
    for (const p of pushes) await pushTo(ctx, admins.map((u) => u._id), 'admin', p, '/manage/admin/jobs');
    return null;
  },
});

/** For an uptime monitor (`GET /health`, convex/http.ts): false when the watch itself or any job stands still. */
export const healthy = internalQuery({
  args: { now: v.number() },
  returns: v.boolean(),
  handler: async (ctx, { now }) => {
    const rows = await ctx.db.query('jobRuns').take(200);
    const watch = rows.find((r) => r.name === WATCH);
    return !!watch && now - watch.okAt < WATCH_MS && !rows.some((r) => isJob(r.name) && isBroken(r.name, r, now));
  },
});

/** The admin page "Abläufe": every job, what stands still first. */
export const list = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const rows = new Map((await ctx.db.query('jobRuns').take(200)).map((r) => [r.name, r]));
    return JOB_NAMES.flatMap((name) => {
      const row = rows.get(name);
      return row ? [{ name, label: JOBS[name].label, okAt: row.okAt, error: row.error ?? null, broken: isBroken(name, row, now) }] : [];
    }).sort((a, b) => Number(b.broken) - Number(a.broken) || Number(!!b.error) - Number(!!a.error));
  },
});
