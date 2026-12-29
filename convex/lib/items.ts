// The event or place behind a saved reference (drop picks, evening stops, list items): one lookup for all of them.
import type { QueryCtx } from '../_generated/server';
import { cached } from './cache';

export type ItemRef = { kind: 'event' | 'place'; id: string };

/** An event that is on for the people who have it: published, or a cinema showing someone put in a plan (convex/cinema.ts). Never a listing's test. */
export const isOn = (e: { status: string }) => e.status === 'published' || e.status === 'showing';

/** The document behind a ref in any status, or null when the id is no longer (or never was) one. */
export async function itemDoc(ctx: QueryCtx, item: ItemRef, get = cached(ctx)) {
  if (item.kind === 'event') {
    const id = ctx.db.normalizeId('events', item.id);
    const event = await get(id);
    return event ? { kind: 'event' as const, event } : null;
  }
  const id = ctx.db.normalizeId('places', item.id);
  const place = await get(id);
  return place ? { kind: 'place' as const, place } : null;
}

/** The published event (with its place if published) or published place behind a ref; null once taken down. `get`: the caller's `cached`, when several lists share entries. */
export async function publishedItem(ctx: QueryCtx, item: ItemRef, get = cached(ctx)) {
  const doc = await itemDoc(ctx, item, get);
  if (doc?.kind === 'place') return doc.place.status === 'published' ? doc : null;
  if (!doc || !isOn(doc.event)) return null;
  const place = await get(doc.event.placeId);
  return { kind: 'event' as const, event: doc.event, place: place?.status === 'published' ? place : null };
}
