import type { Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import type { Stock } from './stock';
import { DAY } from './time.ts';

type Crop = { x: number; y: number; zoom: number; fit?: 'fill' | 'whole' };
type WithImage = {
  imageUrl?: string;
  imageCrop?: Crop;
  imageId?: Id<'_storage'>;
  imageCopyId?: Id<'_storage'>;
  imageHidden?: boolean;
  imageCredit?: { creator: string; pageUrl: string };
  stockImage?: Stock & { storageId?: Id<'_storage'> };
  picturesOff?: true;
};

// The client's picker takes these too (src/utils/pick-image.ts re-exports them). No SVG (can carry scripts), no HEIC (Android and browsers don't draw it).
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/**
 * A picture somebody just uploaded, or null. The upload URL accepts anything, so this checks what actually arrived. Only
 * from the last day: an older file may be another entry's (a former member knows its id), and replacing or deleting this
 * entry would delete it there.
 * shortcut: freshness, not ownership; record the organizer per upload (an `uploads` table) to close the last day too.
 */
export async function freshUpload(ctx: QueryCtx, id: Id<'_storage'>) {
  const file = await ctx.db.system.get(id);
  return file && IMAGE_TYPES.includes(file.contentType ?? '') && file.size <= MAX_IMAGE_BYTES && file._creationTime >= Date.now() - DAY ? file : null;
}

/** Furthest a framed picture zooms in (src/screens/manage/photo-crop.tsx steps up to it). */
export const MAX_ZOOM = 3;

/** A crop as sent by a form: null (or nonsense) clears it, numbers are clamped to what the clients can draw. */
export function cleanCrop(crop: Crop | null | undefined): Crop | undefined {
  if (!crop || ![crop.x, crop.y, crop.zoom].every(Number.isFinite)) return undefined;
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
  return { x: clamp(crop.x, 0, 1), y: clamp(crop.y, 0, 1), zoom: clamp(crop.zoom, 1, MAX_ZOOM), ...(crop.fit && { fit: crop.fit }) };
}

/** Pasted links must be https and short; anything else is dropped (returns undefined). */
export function cleanImageUrl(raw: string | undefined) {
  const url = raw?.trim();
  if (!url) return undefined;
  if (url.length > 500 || !/^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/.test(url)) return undefined;
  return url;
}

/**
 * May the server fetch this link to copy it (convex/mirror.ts)? https on the default port, a public-looking host name:
 * no IP literals, no localhost / single-label / .local / .internal names.
 * Every redirect hop is checked again by the callers (links.ts, mirror.ts: `redirect: 'manual'`).
 * shortcut: checks the name only, not what it resolves to (a public name pointing at a private IP, DNS rebinding). What
 * holds that back is TLS: a fetch only succeeds when the internal host presents a valid certificate for the attacker's
 * name. The V8 runtime has no DNS and its fetch can't pin an address, so the real fix moves both fetches into a Node
 * action (node:https with a `lookup` that rejects private, loopback and link-local addresses) or behind an egress proxy
 * that blocks RFC 1918; do that if the backend ever shares a network with internal https services.
 */
export function fetchableUrl(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return false;
  const host = u.hostname.toLowerCase().replace(/\.$/, ''); // WHATWG URL already turned 0x7f.1 / 2130706433 into 127.0.0.1
  if (host.startsWith('[') || /^[\d.]+$/.test(host) || !host.includes('.')) return false;
  return !/(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(host);
}

/** The copied file's type, if it is one we keep ("image/jpeg; charset=…" counts as image/jpeg). */
export function imageType(contentType: string | null) {
  const type = contentType?.split(';')[0].trim().toLowerCase() ?? '';
  return IMAGE_TYPES.includes(type) ? type : null;
}

const storageUrl = async (ctx: QueryCtx, id: Id<'_storage'> | undefined) => (id ? await ctx.storage.getUrl(id) : null);

/**
 * Which stored files may stand for an entry's own picture, best first. `off` = its Place said no to the picture
 * release (docs/tech/OUTREACH.md): nothing of its own shows, neither a picture from a source nor one we set for it.
 */
export function ownIds<T>(doc: { imageId?: T; imageCopyId?: T }, off: boolean): (T | undefined)[] {
  return off ? [] : [doc.imageId, doc.imageCopyId];
}

/** One entry's own picture: the upload wins over the copy of the pasted link. Never the link itself (privacy, see DATA_MODEL.md#images). */
async function own(ctx: QueryCtx, doc: WithImage, off: boolean) {
  for (const id of ownIds(doc, off)) {
    const url = await storageUrl(ctx, id);
    if (url) return url;
  }
  return null;
}

/**
 * What clients show. `noImage` = the owner switched pictures off for this entry: show no media area at all.
 * Otherwise `image` is the entry's picture, else the parent's (an event inherits its place's), else a stock photo
 * (the entry's, else the parent's) with its `credit`, else null (the client draws the brand fallback).
 * `crop` = how its owner framed an own picture (never a stock photo's).
 * A Place that said no to the picture release (`picturesOff`) shows a free stock photo or the brand fallback, and so
 * do its events.
 */
export async function imageFor(ctx: QueryCtx, doc: WithImage, parent?: WithImage | null) {
  if (doc.imageHidden) return { image: null, noImage: true, credit: null, crop: null };
  const p = parent && !parent.imageHidden ? parent : null;
  // A picture the finder took from a source's page carries that source as its credit (an upload replaces both).
  const creditOf = (d: WithImage) => (d.imageCredit && !d.imageId ? { title: '', creator: d.imageCredit.creator, license: '', licenseUrl: d.imageCredit.pageUrl, pageUrl: d.imageCredit.pageUrl } : null);
  const off = (parent ?? doc).picturesOff === true;
  const mine = await own(ctx, doc, off);
  if (mine) return { image: mine, noImage: false, credit: creditOf(doc), crop: doc.imageCrop ?? null };
  const parents = p ? await own(ctx, p, off) : null;
  if (parents) return { image: parents, noImage: false, credit: creditOf(p!), crop: p!.imageCrop ?? null };
  const stock = doc.stockImage ?? p?.stockImage;
  if (!stock) return { image: null, noImage: false, credit: null, crop: null };
  const { url: _url, storageId, ...credit } = stock;
  const image = await storageUrl(ctx, storageId); // not copied yet (or the copy failed): brand fallback, no credit
  return image ? { image, noImage: false, credit, crop: null } : { image: null, noImage: false, credit: null, crop: null };
}
