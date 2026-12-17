// Places as vectors (docs/tech/RANKING.md "Learning"): what a place is, in its own words, turned into numbers once, so
// "more like the bars you saved" works from the first save, without anyone else's data. Daily (convex/crons.ts) and by
// hand: `npx convex run embed:sweep`. Only what the place page shows anyway is sent to the model.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery } from './_generated/server';
import { env } from './lib/env';
import { nearest, placeText, textHash } from './lib/learn';

const MODEL = 'gemini-embedding-2';
const DIMS = 256;
const BATCH = 50;
const CAP = 1000; // shortcut: every vector of a region is compared with every other in one action; a vector index past that

/** Published places whose text changed since their vector was made (or that have none), a batch of them. */
export const todo = internalQuery({
  args: {},
  handler: async (ctx) => {
    const [places, vectors] = await Promise.all([ctx.db.query('places').take(CAP * 2), ctx.db.query('placeVectors').take(CAP * 2)]);
    const hashes = new Map(vectors.map((row) => [row.placeId as string, row.hash]));
    return places
      .filter((place) => place.status === 'published')
      .map((place) => ({ placeId: place._id, text: placeText(place) }))
      .filter(({ placeId, text }) => hashes.get(placeId) !== textHash(`${MODEL}:${text}`))
      .slice(0, BATCH);
  },
});

export const store = internalMutation({
  args: { rows: v.array(v.object({ placeId: v.id('places'), hash: v.string(), vector: v.array(v.float64()) })) },
  handler: async (ctx, { rows }) => {
    for (const row of rows) {
      const old = await ctx.db.query('placeVectors').withIndex('by_place', (q) => q.eq('placeId', row.placeId)).first();
      if (old) await ctx.db.replace(old._id, row);
      else await ctx.db.insert('placeVectors', row);
    }
  },
});

/** Every published place's vector, with its region and name. */
export const vectors = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query('placeVectors').take(CAP);
    const places = await Promise.all(rows.map((row) => ctx.db.get(row.placeId)));
    return rows.flatMap((row, i) => (places[i]?.status === 'published' ? [{ id: row.placeId, cityId: places[i].cityId, name: places[i].name, vector: row.vector }] : []));
  },
});

/** Written only where it changed, so the shared feed cache survives a run that found nothing new. */
export const setLike = internalMutation({
  args: { rows: v.array(v.object({ id: v.id('places'), like: v.array(v.id('places')) })) },
  handler: async (ctx, { rows }) => {
    for (const { id, like } of rows) {
      const place = await ctx.db.get(id);
      if (place && (place.like ?? []).join() !== like.join()) await ctx.db.patch(id, { like: like.length ? like : undefined });
    }
  },
});

async function embed(texts: string[]): Promise<number[][]> {
  const key = (env.GEMINI_API_KEY ?? '').split(',')[0].trim();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:batchEmbedContents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      // This model takes its task as a prefix of the text.
      requests: texts.map((text) => ({ model: `models/${MODEL}`, content: { parts: [{ text: `task: sentence similarity | query: ${text}` }] }, output_dimensionality: DIMS })),
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`embed ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { embeddings?: { values?: number[] }[] };
  const out = (body.embeddings ?? []).map((e) => e.values ?? []);
  if (out.length !== texts.length || out.some((vector) => vector.length === 0)) throw new Error('embed: unexpected answer');
  return out;
}

type Vector = { id: Id<'places'>; cityId: Id<'cities'>; name: string; vector: number[] };
const byRegion = (rows: Vector[]) => Map.groupBy(rows, (row) => row.cityId as string);

/** Embeds what is new or changed, then writes each place's nearest (`places.like`). `force`: the neighbours again, e.g. after changing `LIKE_MIN`. */
export const sweep = internalAction({
  args: { force: v.optional(v.boolean()) },
  handler: async (ctx, { force }): Promise<string> => {
    if (!env.GEMINI_API_KEY) return 'no key';
    const todo: { placeId: Id<'places'>; text: string }[] = await ctx.runQuery(internal.embed.todo, {});
    if (todo.length > 0) {
      const made = await embed(todo.map((row) => row.text));
      await ctx.runMutation(internal.embed.store, { rows: todo.map((row, i) => ({ placeId: row.placeId, hash: textHash(`${MODEL}:${row.text}`), vector: made[i] })) });
    }
    // More than one batch: the rest first, the neighbours once at the end.
    if (todo.length === BATCH) {
      await ctx.scheduler.runAfter(0, internal.embed.sweep, { force: true });
      return `embedded ${BATCH}, more to do`;
    }
    if (todo.length === 0 && !force) return 'nothing new';
    const all: Vector[] = await ctx.runQuery(internal.embed.vectors, {});
    for (const region of byRegion(all).values()) {
      const near = nearest(region);
      await ctx.runMutation(internal.embed.setLike, { rows: region.map((row) => ({ id: row.id, like: (near.get(row.id) ?? []).map((x) => x.id as Id<'places'>) })) });
    }
    return `embedded ${todo.length}, neighbours for ${all.length}`;
  },
});

/** `npx convex run embed:report`: for a look at what "similar" means before trusting `LIKE_MIN`: each place's three nearest, with how near. */
export const report = internalAction({
  args: {},
  handler: async (ctx): Promise<string[]> => {
    const all: Vector[] = await ctx.runQuery(internal.embed.vectors, {});
    const name = new Map(all.map((row) => [row.id as string, row.name]));
    return [...byRegion(all).values()].flatMap((region) =>
      [...nearest(region, 0)].slice(0, 40).map(([id, near]) => `${name.get(id)}: ${near.slice(0, 3).map((x) => `${name.get(x.id)} ${x.sim.toFixed(2)}`).join(', ')}`),
    );
  },
});
