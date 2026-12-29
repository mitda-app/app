// What the feed showed and what was opened (docs/tech/RANKING.md "Learning"). Two things come of it:
// - on this device, how often something was shown without being opened (`ignoredBefore`): the ranking lets it sink.
//   Leaves the device only into the person's own data export ("Meine Daten"), where nothing of it is stored.
// - anonymous outcome rows for the daily fit (POST /learn, convex/learn.ts): the card's factors under a made-up key, and
//   the key again when the card is opened. Nothing goes out while "Nutzung mitzählen" is off (`utils/counting.ts`).
import { FACTORS, seenKey, type Ranked } from '@convex/lib/rank';
import { countingOn } from '@/utils/counting';
import { store } from '@/utils/guest';
import { CONVEX_HTTP as SITE } from '@/utils/origins';

const KEY = 'mitda.shown';
const KEEP = 300; // ~8 KB in appStore
const read = (): Record<string, number> => {
  const counts = store.json<unknown>(KEY, {});
  return counts && typeof counts === 'object' && !Array.isArray(counts) ? (counts as Record<string, number>) : {};
};
/**
 * `seenKey` → the sessions this device showed it in without it being opened. Read once, like `openedBefore`: the feed
 * must not reshuffle while you browse it.
 */
export const ignoredBefore: Readonly<Record<string, number>> = read();

/** A card as the feed shows it. `glance`: among the first of its rail, so it was really in view (it counts as ignored). */
export type ShownCard = { id: string; series?: string | null; pos: number; isPlace: boolean; cat: string; part: string; factors: Ranked['factors'] };
const GLANCE = 3;
const CHUNK = 20; // SHOWN_MAX of convex/lib/learn.ts

// Per app session (a page load on web): item id → its card.
const cards = new Map<string, { key: string; seen: string; opened?: true }>();
const counted = new Set<string>();
const part = () => Math.random().toString(36).slice(2).padEnd(10, '0');

const post = (body: object) => {
  try {
    if (!countingOn()) return;
    fetch(`${SITE}/learn`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
  } catch {
    // No fetch, no base URL: a missing row is fine.
  }
};

/** These cards came near the screen: each counts once per session. Call from an effect. Never throws. */
export function trackShown(items: readonly ShownCard[]): void {
  const fresh = items.filter((item) => !cards.has(item.id));
  if (fresh.length === 0) return;
  const ignored: string[] = [];
  const rows = fresh.map((item) => {
    const card = { key: part() + part(), seen: seenKey({ _id: item.id, series: item.series }) };
    cards.set(item.id, card);
    if (item.pos < GLANCE && !counted.has(card.seen)) {
      counted.add(card.seen);
      ignored.push(card.seen);
    }
    const x = Object.fromEntries(FACTORS.flatMap((factor) => (item.factors[factor] === 1 ? [] : [[factor, item.factors[factor]]])));
    return { key: card.key, pos: item.pos, isPlace: item.isPlace, item: item.isPlace ? item.id : undefined, cat: item.cat, part: item.part, x };
  });
  // Most of what scrolls by counts nothing: then the record is neither read nor written.
  if (ignored.length) {
    const counts = read();
    for (const seen of ignored) counts[seen] = (counts[seen] ?? 0) + 1;
    store.set(KEY, JSON.stringify(Object.fromEntries(Object.entries(counts).slice(-KEEP))));
  }
  for (let i = 0; i < rows.length; i += CHUNK) post({ shown: rows.slice(i, i + CHUNK) });
}

/** A detail page was opened (`useSeen`): it is not ignored any more, and if a card led there, the card worked. Never throws. */
export function trackOpened(id: string): void {
  const card = cards.get(id);
  const counts = read();
  const seen = card?.seen ?? id;
  if (counts[seen] !== undefined) {
    delete counts[seen];
    store.set(KEY, JSON.stringify(counts));
  }
  if (!card || card.opened) return;
  card.opened = true;
  post({ opened: card.key });
}
