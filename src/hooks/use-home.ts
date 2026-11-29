import { useAction } from 'convex/react';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import type { HomeAnswer, LatLng } from '@convex/lib/transit';
import { askOnce } from '@/utils/ask-once';
import { deviceValue } from '@/utils/device-value';
import { guestToken, saveHome, savedHome, type HomeStop } from '@/utils/guest';

// The home stop stays on this device (docs/tech/TRANSIT.md "Privacy"); like useAge, every hook subscribes to one value.
const device = deviceValue(savedHome(), (h) => saveHome(h ?? null));

export function useHomeStop() {
  const home = useSyncExternalStore(device.subscribe, device.get, () => undefined);
  const setHome = (next: HomeStop | null) => {
    answers.clear();
    device.set(next ?? undefined);
  };
  return { home, setHome };
}

// Answers for this session only: the server keeps nothing (no home towns in the database). The maps rows still work without one.
const UNKNOWN: HomeAnswer = { kind: 'unknown' };
const answers = askOnce<HomeAnswer>(UNKNOWN, (a) => a.kind === 'unknown');

/** Last connection home from `from`, leaving no earlier than `after`. `answer` is undefined while loading. */
export function useWayHome(from: LatLng | undefined, after: number) {
  const { home } = useHomeStop();
  const ask = useAction(api.transit.home);
  const valid = !!from && !!home && Number.isFinite(from.lat) && Number.isFinite(from.lng) && Number.isFinite(after);
  const key = valid ? `${from!.lat},${from!.lng}|${home!.lat},${home!.lng}|${Math.round(after / 60_000)}` : '';
  // The answer this hook last received. Kept in state, not read from the shared cache alone: React Compiler memoizes a
  // render's reads of a module-level cache by `key`, so an answer that lands under the same key would never show.
  const [got, setGot] = useState<{ key: string; answer: HomeAnswer }>();
  const [fromLat, fromLng, homeLat, homeLng] = [from?.lat, from?.lng, home?.lat, home?.lng];

  // Re-runs within the same key are free: a fresh or pending answer is reused.
  useEffect(() => {
    if (!key || answers.fresh(key)) return;
    let live = true;
    // Only the coordinates: the action's validator rejects extra fields (pages pass whole places).
    const args = { from: { lat: fromLat!, lng: fromLng! }, home: { lat: homeLat!, lng: homeLng! }, after, guestToken: guestToken() };
    answers.ask(key, () => ask(args)).then((answer) => live && setGot({ key, answer }));
    return () => {
      live = false;
    };
  }, [key, fromLat, fromLng, homeLat, homeLng, after, ask]);

  // Without a place position there is nothing to ask: answer "unknown" instead of a skeleton that never ends.
  return { home, answer: !home ? undefined : !key ? UNKNOWN : got?.key === key ? got.answer : answers.get(key) };
}
