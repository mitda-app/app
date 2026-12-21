// "Testpublikum" (docs/tech/RANKING.md "Test audience"): tonight as six made-up people would see it, and what feels wrong
// about it. Admins only, on request. It reads what guests are shown and changes none of it. The people, their top five,
// the prompt and what of an answer counts: lib/audience.ts.
import { ConvexError, v } from 'convex/values';

import { api, internal } from './_generated/api';
import { action, internalMutation, query } from './_generated/server';
import { ask } from './ai';
import { requireAdmin } from './lib/access';
import { AUDIENCE_PROMPT, AUDIENCE_SCHEMA, audienceInput, isChange, readLines, topFive, weightsOf, WHO, type Asked, type Change, type Line, type Scene } from './lib/audience';
import { cityBySlug, requireCity } from './lib/city';
import { hit } from './lib/rateLimit';
import { errorParts, isPaused } from './lib/sourceProblem';
import { HOUR } from './lib/time';
import schema from './schema';

const changeV = v.object({ what: v.string(), more: v.boolean() });
const ASKS = 12; // an hour, all admins together

/** Tonight as of `at`, from the feed's own queries: the events, and the first page of Places, as every guest gets them. */
export const tonight = query({
  args: { citySlug: v.string(), at: v.number() },
  handler: async (ctx, { citySlug, at }): Promise<Scene> => {
    await requireAdmin(ctx);
    const [events, places, learned] = await Promise.all([
      ctx.runQuery(api.feed.list, { citySlug, range: 'tonight', now: at }),
      ctx.runQuery(api.feed.placePage, { citySlug, now: at, limit: 30 }),
      ctx.runQuery(api.learn.current, {}),
    ]);
    return { at, events, places: places.rows, learned };
  },
});

/** The last ask: what was said about which rows. The page shows a line only over the very rows it is about. */
export const latest = query({
  args: { citySlug: v.string() },
  handler: async (ctx, { citySlug }) => {
    await requireAdmin(ctx);
    const city = await cityBySlug(ctx, citySlug);
    const run = city
      ? await ctx.db
          .query('audienceRuns')
          .withIndex('by_city', (q) => q.eq('cityId', city._id))
          .first()
      : null;
    return run && { at: run.at, change: (run.change ?? null) as Change | null, lines: run.lines as Line[] };
  },
});

export const allow = internalMutation({
  args: { citySlug: v.string() },
  handler: async (ctx, { citySlug }) => {
    await requireAdmin(ctx);
    await requireCity(ctx, citySlug);
    await hit(ctx, 'audience', ASKS, HOUR);
  },
});

export const keep = internalMutation({
  args: { citySlug: v.string(), at: v.number(), change: v.optional(changeV), lines: schema.tables.audienceRuns.validator.fields.lines },
  handler: async (ctx, { citySlug, ...run }) => {
    const { _id: cityId } = await requireCity(ctx, citySlug);
    const old = await ctx.db
      .query('audienceRuns')
      .withIndex('by_city', (q) => q.eq('cityId', cityId))
      .first();
    if (old) await ctx.db.replace(old._id, { cityId, ...run });
    else await ctx.db.insert('audienceRuns', { cityId, ...run });
  },
});

/** "Neu fragen": one ask for all six, and for their lists after the change too when there is one. */
export const look = action({
  args: { citySlug: v.string(), at: v.number(), change: v.optional(changeV) },
  handler: async (ctx, { citySlug, at, change }): Promise<null> => {
    if (change && !isChange(change)) throw new ConvexError('bad change');
    await ctx.runMutation(internal.audience.allow, { citySlug });
    const scene: Scene = await ctx.runQuery(api.audience.tonight, { citySlug, at });
    const { before, after } = weightsOf(scene.learned, (change as Change | undefined) ?? null);
    const asked: Asked[] = WHO.flatMap((who) => [
      { who, after: false, rows: topFive(scene, who, before) },
      ...(change ? [{ who, after: true, rows: topFive(scene, who, after) }] : []),
    ]);
    if (asked.every((a) => a.rows.length === 0)) throw new ConvexError('nothing tonight');
    const read = (said: unknown) => readLines(said, asked);
    const said = await ask(ctx, 'audience', AUDIENCE_PROMPT, audienceInput(at, asked), AUDIENCE_SCHEMA, { ok: (a) => read(a).every(Boolean) }).catch((e) => {
      if (isPaused(e)) throw new ConvexError(errorParts(e).code);
      console.warn('audience: no answer', e);
      throw new ConvexError('no answer');
    });
    const lines = read(said).filter((l) => l !== null);
    if (lines.length === 0) throw new ConvexError('no answer');
    await ctx.runMutation(internal.audience.keep, { citySlug, at, change, lines });
    return null;
  },
});
