import { useAction } from 'convex/react';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import type { LatLng, LegAnswer, Mode } from '@convex/lib/transit';

export type LegAsk = { from: LatLng | null; to: LatLng | null; arriveBy: number; mode: Mode };

// Like use-home: answers for this session only, requests in flight shared, re-asked after FRESH_MS.
const answers = new Map<string, { at: number; answer: LegAnswer }>();
const pending = new Map<string, Promise<LegAnswer>>();
const FRESH_MS = 5 * 60_000;
const FAILED_MS = 30_000; // "unknown" may be a hiccup: ask again soon
const GIVE_UP_MS = 8_000; // never load forever
const UNKNOWN: LegAnswer = { kind: 'unknown' };

const fresh = (key: string) => {
  const hit = answers.get(key);
  return !!hit && Date.now() - hit.at < (hit.answer.kind === 'unknown' ? FAILED_MS : FRESH_MS);
};
const ok = (p: LatLng | null): p is LatLng => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
// '' = nothing to ask (no positions); null = no leg.
const keyOf = (l: LegAsk | null) =>
  !l ? null : ok(l.from) && ok(l.to) && Number.isFinite(l.arriveBy)
    ? `${l.from.lat},${l.from.lng}|${l.to.lat},${l.to.lng}|${Math.round(l.arriveBy / 60_000)}|${l.mode}`
    : '';

/** Live answers for an evening's legs, index-aligned: undefined = no leg or still loading (the previous answer stays meanwhile). */
export function useLegs(legs: (LegAsk | null)[]): (LegAnswer | undefined)[] {
  const ask = useAction(api.transit.leg);
  const keys = legs.map(keyOf);
  const joined = keys.join(' ');
  // Last shown answer per index, with its key: a changed mode or time between the same two spots keeps it until the new
  // one lands, no flicker. Other spots (a new evening) never inherit it: the engine's estimate shows meanwhile.
  const [shown, setShown] = useState<({ key: string; answer: LegAnswer } | undefined)[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), FRESH_MS);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let live = true;
    const settle = () =>
      live &&
      setShown((s) =>
        keys.map((k, i) => {
          const hit = k ? answers.get(k)?.answer : undefined;
          return hit && k ? { key: k, answer: hit } : s[i];
        }),
      );
    legs.forEach((l, i) => {
      const key = keys[i];
      if (!l || !key || fresh(key)) return;
      let request = pending.get(key);
      if (!request) {
        // Only the coordinates: the action's validator rejects extra fields (pages pass whole places).
        const args = { from: { lat: l.from!.lat, lng: l.from!.lng }, to: { lat: l.to!.lat, lng: l.to!.lng }, arriveBy: l.arriveBy, mode: l.mode };
        request = Promise.race([ask(args), new Promise<LegAnswer>((resolve) => setTimeout(() => resolve(UNKNOWN), GIVE_UP_MS))])
          .catch(() => UNKNOWN)
          .then((answer) => {
            answers.set(key, { at: Date.now(), answer });
            pending.delete(key);
            return answer;
          });
        pending.set(key, request);
      }
      request.then(settle);
    });
    return () => {
      live = false;
    };
    // `joined` covers every leg's positions, time and mode; `tick` re-asks stale ones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined, tick]);

  return keys.map((k, i) => (k === null ? undefined : k === '' ? UNKNOWN : (answers.get(k)?.answer ?? carried(shown[i], k))));
}

/** The previous answer at this index, only while the leg still runs between the same two spots (key starts "from|to|"). */
const spots = (key: string) => key.split('|').slice(0, 2).join('|');
function carried(prev: { key: string; answer: LegAnswer } | undefined, key: string) {
  return prev && spots(prev.key) === spots(key) ? prev.answer : undefined;
}
