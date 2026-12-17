import { useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { countingOn } from '@/utils/counting';
import { store } from '@/utils/guest';
import { trackOpened } from '@/utils/learn';

const sent = new Set<string>();

const KEY = 'mitda.opened';
const KEEP = 200; // ~7 KB: appStore, not the keychain (src/utils/guest.ts)
const read = (): string[] => {
  const ids = store.json<unknown>(KEY, []);
  return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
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
    trackOpened(id);
    store.set(KEY, JSON.stringify([id, ...read().filter((x) => x !== id)].slice(0, KEEP)));
    // "Nutzung mitzählen" off: the open stays on the device (the list above), no count goes out.
    if (countingOn()) seen({ id }).catch(() => sent.delete(id)); // offline: the next open counts
  }, [id, seen]);
}
