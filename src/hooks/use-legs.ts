import { useAction } from 'convex/react';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import type { LatLng, LegAnswer, Mode } from '@convex/lib/transit';
import { guestToken } from '@/utils/guest';

/** `leaveAfter`: the stop before ends then (no answer leaves earlier). */
export type LegAsk = { from: LatLng | null; to: LatLng | null; arriveBy: number; leaveAfter?: number };
/** Every way between two stops: the leg's mode switch shows them side by side. */
export type LegOptions = Record<Mode, LegAnswer>;

// Like use-home: answers for this session only, requests in flight shared, re-asked after FRESH_MS.
const answers = new Map<string, { at: number; answer: LegOptions }>();
const pending = new Map<string, Promise<LegOptions>>();
const FRESH_MS = 5 * 60_000;
const FAILED_MS = 30_000; // "unknown" may be a hiccup: ask again soon
const GIVE_UP_MS = 8_000; // never load forever
const UNKNOWN: LegOptions = { walk: { kind: 'unknown' }, transit: { kind: 'unknown' }, car: { kind: 'unknown' } };

const failed = (o: LegOptions) => Object.values(o).every((a) => a.kind === 'unknown');
const fresh = (key: string) => {
  const hit = answers.get(key);
  return !!hit && Date.now() - hit.at < (failed(hit.answer) ? FAILED_MS : FRESH_MS);
};
const ok = (p: LatLng | null): p is LatLng => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
const minute = (ms: number | undefined) => (ms == null ? '' : Math.round(ms / 60_000));
// '' = nothing to ask (no positions); null = no leg.
const keyOf = (l: LegAsk | null) =>
  !l ? null : ok(l.from) && ok(l.to) && Number.isFinite(l.arriveBy)
    ? `${l.from.lat},${l.from.lng}|${l.to.lat},${l.to.lng}|${minute(l.arriveBy)}|${minute(l.leaveAfter)}`
    : '';

/** Live answers for an evening's legs, index-aligned: undefined = no leg or still loading (the previous answer stays meanwhile). */
export function useLegs(legs: (LegAsk | null)[]): (LegOptions | undefined)[] {
  const ask = useAction(api.transit.legOptions);
  const keys = legs.map(keyOf);
  const joined = keys.join(' ');
  // Last shown answer per index, with its key: a changed time between the same two spots keeps it until the new one
  // lands, no flicker. Other spots (a new evening) never inherit it: the engine's estimate shows meanwhile.
  const [shown, setShown] = useState<({ key: string; answer: LegOptions } | undefined)[]>([]);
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
        const args = { from: { lat: l.from!.lat, lng: l.from!.lng }, to: { lat: l.to!.lat, lng: l.to!.lng }, arriveBy: l.arriveBy, leaveAfter: l.leaveAfter, guestToken: guestToken() };
        request = Promise.race([ask(args), new Promise<LegOptions>((resolve) => setTimeout(() => resolve(UNKNOWN), GIVE_UP_MS))])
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
    // `joined` covers every leg's positions and times; `tick` re-asks stale ones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined, tick]);

  return keys.map((k, i) => (k === null ? undefined : k === '' ? UNKNOWN : (answers.get(k)?.answer ?? carried(shown[i], k))));
}

/** The previous answer at this index, only while the leg still runs between the same two spots (key starts "from|to|"). */
const spots = (key: string) => key.split('|').slice(0, 2).join('|');
function carried(prev: { key: string; answer: LegOptions } | undefined, key: string) {
  return prev && spots(prev.key) === spots(key) ? prev.answer : undefined;
}

