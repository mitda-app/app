/** Most of a photo a frame may crop away before it shows the whole photo instead (a 4:3 photo in a 2:1 card loses 33 %: cropped; a square logo loses 50 %: whole). */
const MAX_CROP = 0.4;

/** Does a photo of this shape (width / height) show whole in a frame of that shape, rather than cropped to fill it? */
export function showsWhole(photo: number, frame: number) {
  if (!(photo > 0) || !(frame > 0)) return false;
  return 1 - Math.min(photo, frame) / Math.max(photo, frame) > MAX_CROP;
}

/** How the owner framed a photo (convex/schema.ts `imageCrop`). */
export type Crop = { x: number; y: number; zoom: number; fit?: 'fill' | 'whole' };

/**
 * The photo of a thumbnail, null for the brand art: never a stock photo, whose licence wants its credit beside it, which
 * nobody can read at that size. A picture from the venue's own page (a credit without a licence) shows.
 */
export const thumbImage = (x: { image?: string | null; noImage?: boolean; credit?: { license?: string } | null }) => (x.noImage || x.credit?.license ? null : (x.image ?? null));

/** Whole or cropped in this frame: the owner's choice, else by shape (`showsWhole`). */
export const fitsWhole = (photo: number, frame: number, crop?: Crop | null) => (crop?.fit ? crop.fit === 'whole' : showsWhole(photo, frame));

/**
 * Where a cropped photo sits in its frame, in % of the frame: filling it, zoomed by `crop.zoom`, with the focus point
 * as near the middle as the photo's edges allow (no gaps ever). Null while the shapes are unknown.
 */
export function placement(photo: number, frame: number, { x, y, zoom }: Crop) {
  if (!(photo > 0) || !(frame > 0)) return null;
  // In frame widths: the frame is 1 × 1/frame.
  const height = 1 / frame;
  const w = photo > frame ? height * zoom * photo : zoom;
  const h = w / photo;
  const clamp = (n: number, lo: number) => Math.min(0, Math.max(lo, n));
  const left = clamp(0.5 - x * w, 1 - w);
  const top = clamp(height / 2 - y * h, height - h);
  const pct = (n: number) => `${n * 100}%` as const;
  return { left: pct(left), top: pct(top / height), width: pct(w), height: pct(h / height) };
}

/** Short side in pixels: below MIN an upload is refused, below GOOD it is taken with a note (a 16:9 hero on a 3x phone is ~720 px tall). */
const MIN_IMAGE_SIDE = 400;
const GOOD_IMAGE_SIDE = 720;

/** How sharp an upload will look. An unknown size (0, NaN) is 'ok': the picker could not tell, so nothing is held back. */
export function imageQuality(width: number, height: number): 'ok' | 'low' | 'bad' {
  const side = Math.min(width, height);
  if (!(side > 0)) return 'ok';
  return side < MIN_IMAGE_SIDE ? 'bad' : side < GOOD_IMAGE_SIDE ? 'low' : 'ok';
}
