import { useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { store } from '@/utils/guest';

const sent = new Set<string>();

const KEY = 'mitda.opened';
const KEEP = 200;
const read = (): string[] => {
  try {
    const ids: unknown = JSON.parse(store.get(KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
/**
 * What this device opened in earlier sessions, for the ranking's "seen" (docs/tech/RANKING.md). Read once: the feed
 * must not reshuffle while you browse it, so today's opens only count from the next start. Never leaves the device.
 */
export const openedBefore: ReadonlySet<string> = new Set(read());

/** Counts an open of a detail page for the social proof (docs/tech/HYPE.md): once per item per app session, no person attached. */
export function useSeen(id: string | undefined) {
  const seen = useMutation(api.hype.seen);
  useEffect(() => {
    if (!id || sent.has(id)) return;
    sent.add(id);
    store.set(KEY, JSON.stringify([id, ...read().filter((x) => x !== id)].slice(0, KEEP)));
    seen({ id }).catch(() => sent.delete(id)); // offline: the next open counts
  }, [id, seen]);
}
