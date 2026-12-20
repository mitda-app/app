// The event or place behind a saved reference (drop picks, evening stops, list items): one lookup for all of them.
import type { QueryCtx } from '../_generated/server';

export type ItemRef = { kind: 'event' | 'place'; id: string };

/** An event that is on for the people who have it: published, or a cinema showing someone put in a plan (convex/cinema.ts). Never a listing's test. */
export const isOn = (e: { status: string }) => e.status === 'published' || e.status === 'showing';

/** The document behind a ref in any status, or null when the id is no longer (or never was) one. */
export async function itemDoc(ctx: QueryCtx, item: ItemRef) {
  if (item.kind === 'event') {
    const id = ctx.db.normalizeId('events', item.id);
    const event = id && (await ctx.db.get(id));
    return event ? { kind: 'event' as const, event } : null;
  }
  const id = ctx.db.normalizeId('places', item.id);
  const place = id && (await ctx.db.get(id));
  return place ? { kind: 'place' as const, place } : null;
}

/** The published event (with its place if published) or published place behind a ref; null once taken down. */
export async function publishedItem(ctx: QueryCtx, item: ItemRef) {
  const doc = await itemDoc(ctx, item);
  if (doc?.kind === 'place') return doc.place.status === 'published' ? doc : null;
  if (!doc || !isOn(doc.event)) return null;
  const place = doc.event.placeId ? await ctx.db.get(doc.event.placeId) : null;
  return { kind: 'event' as const, event: doc.event, place: place?.status === 'published' ? place : null };
}
