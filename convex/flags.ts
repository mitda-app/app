// Flags (docs/tech/FLAGS.md): what the app reads, what server code checks, and the admins' controls.
// The registry and the evaluation are pure, in convex/lib/flags.ts; this file only stores, logs and reads.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, optionalUser, requireAdmin } from './lib/access';
import {
  experimentResults,
  FLAG_KEYS,
  inAudience,
  isFlagKey,
  resolve,
  ruleProblem,
  specOf,
  SURFACES,
  type FlagKey,
  type FlagRule,
  type FlagValue,
  type Surface,
  type Who,
  versionNumber,
} from './lib/flags';
import { pushTo } from './lib/notify';
import { dayOf } from './lib/pulse';
import { DAY } from './lib/time';
import { flagRuleV } from './schema';

// shortcut: every read loads all rule rows; fine for the few hundred flags a team keeps, index per key when it is thousands.
const rulesOf = async (ctx: QueryCtx) => new Map((await ctx.db.query('flags').take(1000)).map((r) => [r.key, r]));
const rowOf = (ctx: QueryCtx, key: string) =>
  ctx.db
    .query('flags')
    .withIndex('by_key', (q) => q.eq('key', key))
    .unique();

/** Who the server knows: the account, whether it is an admin, and the account as the bucket unit. App facts stay unknown. */
async function serverWho(ctx: QueryCtx): Promise<Who> {
  const user = await optionalUser(ctx);
  return { account: !!user, admin: !!user?.isAdmin, unit: user?._id };
}

/**
 * Server check of a release or kill flag (FLAGS.md §5.4). Lenient on what only the app knows (surface, version, city,
 * a guest's install): it refuses only who it knows to be outside. A function guarded by it throws when this is false.
 */
export async function flagOn(ctx: QueryCtx, key: FlagKey): Promise<boolean> {
  return resolve(key, (await rowOf(ctx, key))?.rule, await serverWho(ctx), true).value === true;
}

/** Server side of an experiment: the caller's variant, or the default when it cannot tell. */
export async function variantOf(ctx: QueryCtx, key: FlagKey): Promise<string> {
  return String(resolve(key, (await rowOf(ctx, key))?.rule, await serverWho(ctx), true).value);
}

const short = (s: string | undefined, n: number) => (typeof s === 'string' && s.length > 0 ? s.slice(0, n) : undefined);

/**
 * Every flag's value for the caller (FLAGS.md §5.1): values only, never the rules. Public, signed in or not.
 * KEEP COMPATIBLE: every build calls it at start. Only add optional args and new keys in `values`.
 */
export const mine = query({
  args: { installId: v.optional(v.string()), surface: v.optional(v.string()), version: v.optional(v.string()), city: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await optionalUser(ctx);
    const surface = SURFACES.includes(args.surface as Surface) ? (args.surface as Surface) : undefined;
    const who: Who = {
      account: !!user,
      admin: !!user?.isAdmin,
      surface,
      version: short(args.version, 20),
      city: short(args.city, 60),
      unit: user?._id ?? short(args.installId, 200),
    };
    const rules = await rulesOf(ctx);
    const values: Record<string, FlagValue> = {};
    const experiments: string[] = [];
    for (const key of FLAG_KEYS) {
      const r = resolve(key, rules.get(key)?.rule, who);
      values[key] = r.value;
      if (r.inExperiment) experiments.push(key);
    }
    return { values, experiments };
  },
});

// --- Admin (FLAGS.md §6) ---

type Logged = { before: FlagRule | null; after: FlagRule | null; via?: 'undo' | 'schedule' };

/** Writes `rule` (null: back to the build's default, row gone), logs before and after, tells the other admins when it matters. */
async function apply(ctx: MutationCtx, key: FlagKey, rule: FlagRule | null, user: Doc<'users'>, via?: Logged['via']) {
  const spec = specOf(key);
  if (rule) {
    const problem = ruleProblem(spec, rule);
    if (problem) throw new ConvexError(`invalid flag rule: ${problem}`);
  }
  const row = await rowOf(ctx, key);
  const before = row?.rule ?? null;
  if (JSON.stringify(before) === JSON.stringify(rule)) return;
  if (row && !rule) await ctx.db.delete(row._id);
  else if (row && rule) await ctx.db.patch(row._id, { rule, updatedBy: user._id, updatedAt: Date.now() });
  else if (rule) await ctx.db.insert('flags', { key, rule, updatedBy: user._id, updatedAt: Date.now() });
  const logged: Logged = { before, after: rule, via };
  await audit(ctx, { user }, 'flag.set', { target: 'flag:' + key, detail: JSON.stringify(logged) });
  // A kill switch, or anything that now or before reached everyone: the rest of the team hears of it.
  if (spec.kind === 'kill' || before?.state === 'everyone' || rule?.state === 'everyone') {
    const admins = await ctx.db
      .query('users')
      .withIndex('by_admin', (q) => q.eq('isAdmin', true))
      .take(50);
    const who = via === 'schedule' ? 'Zeitplan' : (user.name ?? 'Jemand');
    await pushTo(
      ctx,
      admins.filter((a) => a._id !== user._id || via === 'schedule').map((a) => a._id),
      'admin',
      { title: 'Schalter geändert', body: `${who}: ${key} → ${describe(rule)}` },
      '/manage/admin/flags',
    );
  }
}

/** The state in a few words, for the push and the log. */
function describe(rule: FlagRule | null): string {
  if (!rule || rule.state === 'default') return 'Standard';
  if (rule.state === 'everyone') return `alle: ${String(rule.value)}`;
  return `${rule.percent} % der Zielgruppe`;
}

const keyArg = (key: string): FlagKey => {
  if (!isFlagKey(key)) throw new ConvexError('unknown flag');
  return key;
};

/** Pending flips of one flag, soonest first. */
const schedulesOf = (ctx: QueryCtx, key: string) =>
  ctx.db
    .query('flagSchedules')
    .withIndex('by_key', (q) => q.eq('key', key))
    .take(50);

/** Set a flag's rule; `null` puts it back to the build's default. `keepSchedules: false` drops its pending flips. */
export const set = mutation({
  args: { key: v.string(), rule: v.union(flagRuleV, v.null()), keepSchedules: v.boolean() },
  handler: async (ctx, { key, rule, keepSchedules }) => {
    const user = await requireAdmin(ctx);
    const k = keyArg(key);
    await apply(ctx, k, rule, user);
    if (!keepSchedules) for (const s of await schedulesOf(ctx, k)) await ctx.db.delete(s._id);
  },
});

/**
 * The way in without the app, for whoever holds the deploy key (FLAGS.md §6 "Without the app"): logged and announced like
 * a change on the admin page, in the name of `adminId`, who must be an admin.
 * `npx convex run flags:cliSet '{"key":"dealClaims","rule":{"state":"everyone","value":false,"audience":{},"percent":100},"adminId":"<users id>"}'`
 */
export const cliSet = internalMutation({
  args: { key: v.string(), rule: v.union(flagRuleV, v.null()), adminId: v.id('users') },
  handler: async (ctx, { key, rule, adminId }) => {
    const user = await ctx.db.get(adminId);
    if (!user?.isAdmin) throw new ConvexError('not an admin');
    await apply(ctx, keyArg(key), rule, user);
  },
});

/** `npx convex run flags:cliList`: every flag's stored rule (null: the build's default) and the admins' ids for `cliSet`. */
export const cliList = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rules = await rulesOf(ctx);
    const admins = await ctx.db
      .query('users')
      .withIndex('by_admin', (q) => q.eq('isAdmin', true))
      .take(50);
    return {
      flags: FLAG_KEYS.map((key) => ({ key, kind: specOf(key).kind, rule: rules.get(key)?.rule ?? null })),
      admins: admins.map((a) => ({ id: a._id, name: a.name ?? null })),
    };
  },
});

/** Put a flag back to what it was before one logged change ("Rückgängig"); itself logged. */
export const undo = mutation({
  args: { logId: v.id('auditLog') },
  handler: async (ctx, { logId }) => {
    const user = await requireAdmin(ctx);
    const entry = await ctx.db.get(logId);
    if (!entry || entry.action !== 'flag.set' || !entry.target?.startsWith('flag:') || !entry.detail) throw new ConvexError('not a flag change');
    const logged = JSON.parse(entry.detail) as Logged;
    await apply(ctx, keyArg(entry.target.slice(5)), logged.before, user, 'undo');
  },
});

/** A flip at `at` (epoch ms). `rule` null: back to the default. */
export const schedule = mutation({
  args: { key: v.string(), at: v.number(), rule: v.union(flagRuleV, v.null()) },
  handler: async (ctx, { key, at, rule }) => {
    const user = await requireAdmin(ctx);
    const k = keyArg(key);
    if (!(at > Date.now()) || at > Date.now() + 366 * DAY) throw new ConvexError('time');
    const problem = rule && ruleProblem(specOf(k), rule);
    if (problem) throw new ConvexError(`invalid flag rule: ${problem}`);
    // The table cannot hold "back to default" as null: a `default` rule means the same and `apply` stores it as is.
    await ctx.db.insert('flagSchedules', { key: k, at, rule: rule ?? { state: 'default', audience: {}, percent: 100 }, by: user._id });
    await audit(ctx, { user }, 'flag.schedule', { target: 'flag:' + k, detail: JSON.stringify({ at, rule }) });
  },
});

export const unschedule = mutation({
  args: { id: v.id('flagSchedules') },
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    await ctx.db.delete(id);
    await audit(ctx, { user }, 'flag.unschedule', { target: 'flag:' + row.key, detail: JSON.stringify({ at: row.at }) });
  },
});

/**
 * Cron, every minute (FLAGS.md §8): applies every flip that is due, oldest first, as the admin who planned it. A failed
 * run leaves the rows, so the next one picks them up; a flip whose author lost admin rights is dropped and logged.
 */
export const applyDue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const due = await ctx.db
      .query('flagSchedules')
      .withIndex('by_at', (q) => q.lte('at', Date.now()))
      .take(100);
    for (const s of due) {
      await ctx.db.delete(s._id);
      const by = await ctx.db.get(s.by);
      if (!isFlagKey(s.key) || !by?.isAdmin || by.bannedAt) {
        console.warn('flags.applyDue: dropped', s.key);
        continue;
      }
      const rule = s.rule.state === 'default' ? null : s.rule;
      if (!rule || !ruleProblem(specOf(s.key), rule)) await apply(ctx, s.key, rule, by, 'schedule');
      else console.warn('flags.applyDue: invalid rule for', s.key);
    }
  },
});

/** The admin page: every flag with its rule, pending flips and last five changes; rows of keys the code no longer knows. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rules = await rulesOf(ctx);
    const names = new Map<Id<'users'>, string | null>();
    const nameOf = async (id: Id<'users'>) => {
      if (!names.has(id)) names.set(id, (await ctx.db.get(id))?.name ?? null);
      return names.get(id)!;
    };
    const flags = await Promise.all(
      FLAG_KEYS.map(async (key) => {
        const row = rules.get(key);
        const log = await ctx.db
          .query('auditLog')
          .withIndex('by_target', (q) => q.eq('target', 'flag:' + key))
          .order('desc')
          .take(5);
        return {
          key,
          spec: specOf(key),
          rule: row?.rule ?? null,
          updatedAt: row?.updatedAt ?? null,
          updatedBy: row ? await nameOf(row.updatedBy) : null,
          schedules: (await schedulesOf(ctx, key)).map((s) => ({ id: s._id, at: s.at, rule: s.rule })),
          log: await Promise.all(log.map(async (l) => ({ id: l._id, at: l._creationTime, action: l.action, by: await nameOf(l.actorId), detail: l.detail ?? null }))),
        };
      }),
    );
    const unknown = [...rules.keys()].filter((k) => !isFlagKey(k));
    return { flags, unknown };
  },
});

// shortcut: counts from at most this many recent installs and says so (`truncated`), as the numbers page does.
const REACH_SCAN = 5000;

/**
 * About how many installs a rule reaches (FLAGS.md §6): installs seen in the last 28 days that fit the audience, times
 * the percent. Installs know platform, version, city and account, not admin, so an admins-only audience counts the team.
 */
export const reach = query({
  args: { key: v.string(), rule: flagRuleV },
  handler: async (ctx, { key, rule }) => {
    await requireAdmin(ctx);
    const k = keyArg(key);
    if (rule.audience.admins) {
      const team = await ctx.db
        .query('users')
        .withIndex('by_admin', (q) => q.eq('isAdmin', true))
        .take(50);
      return { reach: team.length, active: team.length, truncated: false };
    }
    const rows = await ctx.db
      .query('installs')
      .withIndex('by_last_seen', (q) => q.gte('lastSeen', Date.now() - 28 * DAY))
      .order('desc')
      .take(REACH_SCAN);
    const all = { ...rule, percent: 100 };
    const fit = rows.filter((i) => inAudience(k, all, { account: i.account, admin: false, surface: i.platform, version: i.version, city: i.city })).length;
    const share = rule.state === 'everyone' ? 1 : rule.state === 'default' ? 0 : rule.percent / 100;
    return { reach: Math.round((rule.state === 'everyone' ? rows.length : fit) * share), active: rows.length, truncated: rows.length === REACH_SCAN };
  },
});

/** What the edit sheet picks from (no keyboard): the cities, and the versions active installs run, newest first, with counts. */
export const audienceOptions = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const cities = (await ctx.db.query('cities').take(100)).map((c) => ({ slug: c.slug, name: c.name }));
    const rows = await ctx.db
      .query('installs')
      .withIndex('by_last_seen', (q) => q.gte('lastSeen', Date.now() - 28 * DAY))
      .order('desc')
      .take(REACH_SCAN);
    const counts = new Map<string, number>();
    for (const r of rows) if (r.version !== 'unknown') counts.set(r.version, (counts.get(r.version) ?? 0) + 1);
    const versions = [...counts]
      .map(([version, installs]) => ({ version, installs }))
      .sort((a, b) => (versionNumber(b.version) ?? 0) - (versionNumber(a.version) ?? 0));
    return { cities, versions, truncated: rows.length === REACH_SCAN };
  },
});

/** An experiment's counts per variant over the last `days` days (FLAGS.md §7). */
export const results = query({
  args: { key: v.string(), days: v.optional(v.number()) },
  handler: async (ctx, { key, days }) => {
    await requireAdmin(ctx);
    const k = keyArg(key);
    const spec = specOf(k);
    if (spec.kind !== 'experiment') throw new ConvexError('not an experiment');
    const span = Math.min(Math.max(Math.round(days ?? 90), 1), 180);
    const prefix = `x:${k}:`;
    const rows: { step: string; count: number }[] = [];
    // One small index range per day: the funnel holds every count, and these are a few of them.
    for (let i = 0; i < span; i++) {
      const day = dayOf(Date.now() - i * DAY);
      rows.push(
        ...(await ctx.db
          .query('funnel')
          .withIndex('by_day_step', (q) => q.eq('day', day).gte('step', prefix).lt('step', `x:${k};`))
          .take(200)),
      );
    }
    return { variants: experimentResults(k, spec, rows), minSample: spec.minSample ?? 300, days: span };
  },
});
