import { useAction } from 'convex/react';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import type { HomeAnswer, LatLng } from '@convex/lib/transit';
import { guestToken, saveHome, savedHome, type HomeStop } from '@/utils/guest';

// The home stop stays on this device (docs/tech/TRANSIT.md "Privacy"); like useAge, every hook subscribes to one value.
let device = savedHome();
const listeners = new Set<() => void>();

export function useHomeStop() {
  const home = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => device,
    () => undefined,
  );
  const setHome = (next: HomeStop | null) => {
    saveHome(next);
    device = next ?? undefined;
    answers.clear();
    listeners.forEach((l) => l());
  };
  return { home, setHome };
}

// Answers for this session only: the server keeps nothing (no home towns in the database).
const answers = new Map<string, { at: number; answer: HomeAnswer }>();
// Requests in flight, shared: a page that mounts the section twice asks once.
const pending = new Map<string, Promise<HomeAnswer>>();
const FRESH_MS = 5 * 60_000;
const FAILED_MS = 30_000; // "no connection" may be a hiccup: ask again soon
const GIVE_UP_MS = 8_000; // never load forever: the maps rows still work without an answer

const fresh = (key: string) => {
  const hit = answers.get(key);
  return hit && Date.now() - hit.at < (hit.answer.kind === 'unknown' ? FAILED_MS : FRESH_MS) ? hit : undefined;
};

/** Last connection home from `from`, leaving no earlier than `after`. `answer` is undefined while loading. */
export function useWayHome(from: LatLng | undefined, after: number) {
  const { home } = useHomeStop();
  const ask = useAction(api.transit.home);
  const valid = !!from && !!home && Number.isFinite(from.lat) && Number.isFinite(from.lng) && Number.isFinite(after);
  const key = valid ? `${from!.lat},${from!.lng}|${home!.lat},${home!.lng}|${Math.round(after / 60_000)}` : '';
  const [, rerender] = useState(0);

  useEffect(() => {
    if (!key || fresh(key)) return;
    let live = true;
    let request = pending.get(key);
    if (!request) {
      // Only the coordinates: the action's validator rejects extra fields (pages pass whole places).
      const args = { from: { lat: from!.lat, lng: from!.lng }, home: { lat: home!.lat, lng: home!.lng }, after, guestToken: guestToken() };
      request = Promise.race([
        ask(args),
        new Promise<HomeAnswer>((resolve) => setTimeout(() => resolve({ kind: 'unknown' }), GIVE_UP_MS)),
      ])
        .catch((): HomeAnswer => ({ kind: 'unknown' }))
        .then((answer) => {
          answers.set(key, { at: Date.now(), answer });
          pending.delete(key);
          return answer;
        });
      pending.set(key, request);
    }
    request.then(() => live && rerender((n) => n + 1));
    return () => {
      live = false;
    };
    // `key` covers from, home and after.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Without a place position there is nothing to ask: answer "unknown" instead of a skeleton that never ends.
  return { home, answer: !home ? undefined : !key ? ({ kind: 'unknown' } as HomeAnswer) : answers.get(key)?.answer };
}
