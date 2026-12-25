// The words and the fitting on a plan's share card (docs/tech/SHARING.md "Option B"), drawn by convex/card.tsx. Pure.
import { formatPriceLevel, priceText } from './euro.ts';
import { deDate, deTime, deWhen, HOUR, NIGHT_CUT_H, sameNight } from './time.ts';

// A place's kind on the card: fixed German copy like the rest of it, the words of `category` in src/i18n/de.ts.
const KINDS: Record<string, string> = { bar: 'Bar', club: 'Club', beergarden: 'Biergarten', cafe: 'Café', food: 'Essen', culture: 'Kultur', film: 'Kino', sport: 'Sport', games: 'Spiele', music: 'Musik', activity: 'Aktivität' };

export type CardOption = {
  kind: 'event' | 'place';
  title: string;
  startsAt: number;
  placeName: string | null;
  isFree: boolean;
  priceMin: number | null;
  priceLevel: number | null;
  categories: readonly string[];
  cancelled: boolean;
};

/** "Fr., 11.12." when everything is on one night (before 06:00 still counts to the evening before), else null. */
export function cardDay(starts: readonly number[], tz: string) {
  if (!starts.length || !starts.every((s) => sameNight(s, starts[0], tz))) return null;
  return deDate(Math.min(...starts) - NIGHT_CUT_H * HOUR, tz);
}

/** An event's or stop's price, a place's price level: "Kostenlos", "ab 6 €", "€€€", or null. */
export const cardPrice = (o: Pick<CardOption, 'isFree' | 'priceMin' | 'priceLevel'>) => (o.isFree ? 'Kostenlos' : (priceText(o) ?? formatPriceLevel(o.priceLevel)));

/** Where: an event's place by name, a place by its kind (its name is the title). */
export const cardWhere = (o: Pick<CardOption, 'kind' | 'placeName' | 'categories'>) => (o.kind === 'place' ? (o.categories.flatMap((c) => KINDS[c] ?? [])[0] ?? null) : o.placeName);

/** The line under an option: "20:00 · Weltecho · Kostenlos"; with the weekday when the card's headline names no day. */
export function optionMeta(o: CardOption, oneDay: boolean, tz: string) {
  if (o.cancelled) return 'Nicht mehr verfügbar';
  return [oneDay ? deTime(o.startsAt, tz) : deWhen(o.startsAt, tz), cardWhere(o), cardPrice(o)].filter(Boolean).join(' · ');
}

/** `text` up to `end`, without the space or punctuation left at the cut, and the ellipsis. */
const cutAt = (text: string, end: number) => text.slice(0, end).replace(/[\s,;:.!?–-]+$/, '') + '…';

/**
 * A title for `max` lines: as it is, else one size down, and only then cut at the end of a word or of a hyphenated part.
 * `lines` says how many lines a text takes at the normal or the small size (the renderer measures). The type never
 * shrinks further: a first word too long for the lines comes back cut after itself, and the renderer clamps it.
 */
export async function fitTitle(title: string, max: number, lines: (text: string, small: boolean) => Promise<number>) {
  if ((await lines(title, false)) <= max) return { text: title, small: false };
  if ((await lines(title, true)) <= max) return { text: title, small: true };
  const ends = [...title.matchAll(/[\s-]+/g)].map((m) => m.index + (m[0].startsWith('-') ? 1 : 0)).filter((i) => i > 0);
  if (!ends.length) return { text: title, small: true };
  // The longest cut that fits: a shorter text never takes more lines, so halving finds it in a few measurements.
  let lo = 0;
  let hi = ends.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if ((await lines(cutAt(title, ends[mid]), true)) <= max) lo = mid;
    else hi = mid - 1;
  }
  return { text: cutAt(title, ends[lo]), small: true };
}

/** A small file can unpack to gigabytes: what the card renderer still opens (12000 × 12000 at 17 KB took 0.8 GB). */
const MAX_PIXELS = 25_000_000;
export function drawable(b: Uint8Array) {
  const size = imageSize(b);
  const pixels = size ? size.width * size.height : 0;
  return pixels > 0 && pixels <= MAX_PIXELS;
}

/** Width and height of a PNG or JPEG from its first bytes, or null (story sticker: the frame needs the photo's shape). */
export function imageSize(b: Uint8Array) {
  const u16 = (i: number) => (b[i] << 8) | b[i + 1];
  // IHDR. Sides are 32 bits wide; past 65535 it is no picture of ours.
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return u16(16) || u16(20) ? null : { width: u16(18), height: u16(22) };
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    // A start-of-frame segment holds the size; C4, C8 and CC share its range and are something else.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { width: u16(i + 7), height: u16(i + 5) };
    i += 2 + u16(i + 2);
  }
  return null;
}
