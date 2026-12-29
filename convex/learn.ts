// The ranking learns from what it showed (docs/tech/RANKING.md "Learning"). The app posts each card of the lead, the
// "Für dich" rail and the places rail once per session with a key it made up (POST /learn, convex/http.ts), and the key
// again when the card's page is opened. No user, no device: a row cannot be traced to anyone. Once a day the rows are
// fitted (convex/lib/learn.ts) and every client reads the result (`current`).
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation, internalQuery, query } from './_generated/server';
import { fitHours, fitWeights, rareOf, type Outcome } from './lib/learn';
import { hit } from './lib/rateLimit';
import { HOUR, MIN } from './lib/time';

const shownRow = v.object({ key: v.string(), pos: v.number(), isPlace: v.boolean(), item: v.optional(v.string()), cat: v.string(), part: v.string(), x: v.record(v.string(), v.number()) });
// Per IP in 10 minutes: a session posts a handful of calls (the rails of each day it looks at) and one per opened card.
const CALLS = 60;
// Calls with shown rows per IP in an hour (each up to SHOWN_MAX rows): one script can't fill the fit's window alone.
const SHOWN_CALLS = 30;

/** Checked by the route (`outcomeOf`). */
export const shown = internalMutation({
  args: { rows: v.array(shownRow), ipHash: v.string() },
  handler: async (ctx, { rows, ipHash }) => {
    await hit(ctx, `learn:${ipHash}`, CALLS, 10 * MIN);
    await hit(ctx, `learnShown:${ipHash}`, SHOWN_CALLS, HOUR);
    await Promise.all(rows.map((row) => ctx.db.insert('outcomes', { ...row, opened: false })));
  },
});

export const opened = internalMutation({
  args: { key: v.string(), ipHash: v.string() },
  handler: async (ctx, { key, ipHash }) => {
    await hit(ctx, `learn:${ipHash}`, CALLS, 10 * MIN);
    const row = await ctx.db.query('outcomes').withIndex('by_key', (q) => q.eq('key', key)).first();
    if (row && !row.opened) await ctx.db.patch(row._id, { opened: true });
  },
});

const WINDOW = 8000; // shortcut: the fit reads the newest 8000 rows in one query; page it (or sample) past that
/** The newest rows that had an hour to be opened, and the published places. */
export const input = internalQuery({
  args: {},
  handler: async (ctx) => {
    const before = Date.now() - HOUR;
    const rows = await ctx.db.query('outcomes').withIndex('by_creation_time', (q) => q.lt('_creationTime', before)).order('desc').take(WINDOW);
    const places = await ctx.db.query('places').withIndex('by_status_verified', (q) => q.eq('status', 'published')).take(2000); // shortcut: as in convex/hype.ts, one small region
    return {
      rows: rows.map(({ x, pos, opened, isPlace, item, cat, part }) => ({ x, pos, opened, isPlace, item, cat, part })),
      places: places.map((p) => p._id as string),
    };
  },
});

export const save = internalMutation({
  args: { rows: v.number(), opened: v.number(), scale: v.optional(v.number()), weights: v.optional(v.record(v.string(), v.number())), hours: v.record(v.string(), v.number()), rare: v.array(v.string()) },
  handler: async (ctx, args) => {
    for (const old of await ctx.db.query('learned').collect()) await ctx.db.delete(old._id);
    await ctx.db.insert('learned', { at: Date.now(), ...args });
  },
});

/** Daily (convex/crons.ts), or by hand: `npx convex run learn:fit`. Says what it learned. */
export const fit = internalAction({
  args: {},
  handler: async (ctx): Promise<{ rows: number; opened: number; weights: Record<string, number> | null; hours: number; rare: number }> => {
    const { rows, places }: { rows: Outcome[]; places: string[] } = await ctx.runQuery(internal.learn.input, {});
    const fitted = fitWeights(rows);
    const hours = fitHours(rows);
    // Before anything was shown every place would be "rare", which says nothing: exploration starts with the first rows.
    const rare = rows.some((r) => r.isPlace) ? rareOf(places, rows) : [];
    const opened = rows.filter((r) => r.opened).length;
    await ctx.runMutation(internal.learn.save, { rows: rows.length, opened, scale: fitted?.scale, weights: fitted?.weights, hours, rare });
    return { rows: rows.length, opened, weights: fitted?.weights ?? null, hours: Object.keys(hours).length, rare: rare.length };
  },
});

/** Back to the guessed weights until the next fit: `npx convex run learn:reset`. */
export const reset = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const old of await ctx.db.query('learned').collect()) await ctx.db.delete(old._id);
  },
});

/** What every client ranks with (`Viewer.weights`, `hours`, `rare` of lib/rank.ts). The same for everyone; null before the first fit. */
export const current = query({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query('learned').first();
    return row ? { weights: row.weights ?? null, hours: row.hours, rare: row.rare } : null;
  },
});
