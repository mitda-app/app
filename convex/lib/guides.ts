// Curated lists, their authors and the tip line (docs/tech/GUIDES.md): the rules for what an admin may save. Pure.
import { ConvexError } from 'convex/values';

export const GUIDE_MIN_LIVE = 3; // a list with fewer entries still to go to is not shown as a card anywhere
export const GUIDE_MAX_ITEMS = 20;
export const TIP_MAX = 140;
const WHY_MAX = 160;
const SLUG_MAX = 60;

type Item = { kind: 'event' | 'place'; id: string; why?: string };

const line = (raw: string | undefined) => raw?.trim().replace(/\s+/g, ' ') ?? '';
/** A trimmed text of at most `max` characters, undefined when empty; `code` when it is longer. */
function text(raw: string | undefined, max: number, code: string) {
  const s = line(raw);
  if (s.length > max) throw new ConvexError(code);
  return s || undefined;
}

/** "Fünf Bars auf dem Brühl" → "fuenf-bars-auf-dem-bruehl": the address of a list or an author. */
export function slugify(raw: string) {
  const map: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
  return raw
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => map[c])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, '');
}

/** What `guides.save` stores, or ConvexError: 'bad title', 'bad text' (intro or a why too long), 'bad items' (none, too many, one twice). */
export function checkGuide(input: { title: string; intro?: string; items: Item[] }) {
  const title = line(input.title);
  if (title.length < 3 || title.length > 80 || !slugify(title)) throw new ConvexError('bad title');
  const seen = new Set(input.items.map((i) => `${i.kind}:${i.id}`));
  if (input.items.length < 1 || input.items.length > GUIDE_MAX_ITEMS || seen.size !== input.items.length) throw new ConvexError('bad items');
  return {
    title,
    intro: text(input.intro, 400, 'bad text'),
    items: input.items.map(({ kind, id, why }) => ({ kind, id, why: text(why, WHY_MAX, 'bad text') })),
  };
}

/** What `guides.saveAuthor` stores, or ConvexError: 'bad name', 'bad text', 'bad link' (https only). The house needs no role. */
export function checkAuthor(input: { name: string; role?: string; bio?: string; link?: string; house?: boolean }) {
  const name = line(input.name);
  if (name.length < 2 || name.length > 60 || !slugify(name)) throw new ConvexError('bad name');
  const role = text(input.role, 60, 'bad text') ?? '';
  if (!role && !input.house) throw new ConvexError('bad text');
  const link = input.link?.trim() || undefined;
  if (link && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(link)) throw new ConvexError('bad link');
  return { name, role, bio: text(input.bio, 400, 'bad text'), link };
}

/** The tip as stored: one line, undefined to clear it; ConvexError('bad text') past `TIP_MAX`. */
export const checkTip = (raw: string | undefined) => text(raw, TIP_MAX, 'bad text');
