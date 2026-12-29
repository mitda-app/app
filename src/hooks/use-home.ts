import { useAction } from 'convex/react';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import type { HomeAnswer, LatLng, WayAnswer } from '@convex/lib/transit';
import { askOnce } from '@/utils/ask-once';
import { deviceValue } from '@/utils/device-value';
import { guestToken, saveHome, savedHome, type HomeStop } from '@/utils/guest';
import { forgetWays, keepWay } from '@/utils/kept-night-store';

// The home stop stays on this device (docs/tech/TRANSIT.md "Privacy"); like useAge, every hook subscribes to one value.
const device = deviceValue(savedHome(), (h) => saveHome(h ?? null));

const setHome = (next: HomeStop | null) => {
  answers.clear();
  ways.clear();
  forgetWays();
  device.set(next ?? undefined);
};
export const forgetHome = () => setHome(null);

export function useHomeStop() {
  const home = useSyncExternalStore(device.subscribe, device.get, () => undefined);
  return { home, setHome };
}

// Answers for this session: the server keeps nothing (no home towns in the database), the phone the night's last ride
// for a start without reception (src/utils/kept-night.ts). The maps rows still work without one.
const UNKNOWN: HomeAnswer = { kind: 'unknown' };
const answers = askOnce<HomeAnswer>(UNKNOWN, (a) => a.kind === 'unknown');

// "Wann willst du los?": the answer for a chosen moment. `down` (the planner is not answering) is asked again sooner.
const DOWN: WayAnswer = { kind: 'down' };
const NONE: WayAnswer = { kind: 'none' };
const ways = askOnce<WayAnswer>(DOWN, (a) => a.kind === 'down');

/**
 * The way home from `from` for the moment `at` (now, the event's end, a picked time): the first connection from then
 * on and the night's last one. `answer` is undefined while loading; `retry` asks again at once (after `down`).
 */
export function useWay(from: LatLng | undefined, at: number) {
  const { home } = useHomeStop();
  const ask = useAction(api.transit.way);
  const [tries, setTries] = useState(0);
  const valid = !!from && !!home && Number.isFinite(from.lat) && Number.isFinite(from.lng) && Number.isFinite(at);
  const key = valid ? `${from!.lat},${from!.lng}|${home!.lat},${home!.lng}|${Math.round(at / 60_000)}|${tries}` : '';
  // In state, not read from the shared cache alone: see `useWayHome`.
  const [got, setGot] = useState<{ key: string; answer: WayAnswer }>();
  const [fromLat, fromLng, homeLat, homeLng] = [from?.lat, from?.lng, home?.lat, home?.lng];

  useEffect(() => {
    if (!key || ways.fresh(key)) return;
    let live = true;
    const args = { from: { lat: fromLat!, lng: fromLng! }, home: { lat: homeLat!, lng: homeLng! }, at, guestToken: guestToken() };
    ways.ask(key, () => ask(args)).then((answer) => {
      if (!live) return;
      keepWay(args.from, at, answer);
      setGot({ key, answer });
    });
    return () => {
      live = false;
    };
  }, [key, fromLat, fromLng, homeLat, homeLng, at, ask]);

  // Without a place position there is nothing to ask: "no way known" instead of a skeleton that never ends.
  return { home, answer: !home ? undefined : !key ? NONE : got?.key === key ? got.answer : ways.get(key), retry: () => setTries((n) => n + 1) };
}

/** Last connection home from `from`, leaving no earlier than `after`: the plan cards' one line. `answer` is undefined while loading. */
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
    answers.ask(key, () => ask(args)).then((answer) => {
      if (!live) return;
      keepWay(args.from, after, answer);
      setGot({ key, answer });
    });
    return () => {
      live = false;
    };
  }, [key, fromLat, fromLng, homeLat, homeLng, after, ask]);

  // Without a place position there is nothing to ask: answer "unknown" instead of a skeleton that never ends.
  return { home, answer: !home ? undefined : !key ? UNKNOWN : got?.key === key ? got.answer : answers.get(key) };
}
