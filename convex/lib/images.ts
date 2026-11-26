import type { Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import type { Stock } from './stock';

type WithImage = { imageUrl?: string; imageId?: Id<'_storage'>; imageHidden?: boolean; stockImage?: Stock };

/** Pasted links must be https and short; anything else is dropped (returns undefined). */
export function cleanImageUrl(raw: string | undefined) {
  const url = raw?.trim();
  if (!url) return undefined;
  if (url.length > 500 || !/^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/.test(url)) return undefined;
  return url;
}

/** One entry's own picture: the upload wins over the pasted link. */
async function own(ctx: QueryCtx, doc: WithImage) {
  if (doc.imageId) return (await ctx.storage.getUrl(doc.imageId)) ?? doc.imageUrl ?? null;
  return doc.imageUrl ?? null;
}

/**
 * What clients show. `noImage` = the owner switched pictures off for this entry: show no media area at all.
 * Otherwise `image` is the entry's picture, else the parent's (an event inherits its place's), else a stock photo
 * (the entry's, else the parent's) with its `credit`, else null (the client draws the brand fallback).
 */
export async function imageFor(ctx: QueryCtx, doc: WithImage, parent?: WithImage | null) {
  if (doc.imageHidden) return { image: null, noImage: true, credit: null };
  const p = parent && !parent.imageHidden ? parent : null;
  const image = (await own(ctx, doc)) ?? (p ? await own(ctx, p) : null);
  if (image) return { image, noImage: false, credit: null };
  const stock = doc.stockImage ?? p?.stockImage;
  if (!stock) return { image: null, noImage: false, credit: null };
  const { url, ...credit } = stock;
  return { image: url, noImage: false, credit };
}
