/** Most of a photo a frame may crop away before it shows the whole photo instead (a 4:3 photo in a 2:1 card loses 33 %: cropped; a square logo loses 50 %: whole). */
const MAX_CROP = 0.4;

/** Does a photo of this shape (width / height) show whole in a frame of that shape, rather than cropped to fill it? */
export function showsWhole(photo: number, frame: number) {
  if (!(photo > 0) || !(frame > 0)) return false;
  return 1 - Math.min(photo, frame) / Math.max(photo, frame) > MAX_CROP;
}
