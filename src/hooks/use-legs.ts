import { useAction } from 'convex/react';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import type { LatLng, LegAnswer, Mode } from '@convex/lib/transit';
import { askOnce } from '@/utils/ask-once';
import { guestToken } from '@/utils/guest';

/** `leaveAfter`: the stop before ends then (no answer leaves earlier). */
type LegAsk = { from: LatLng | null; to: LatLng | null; arriveBy: number; leaveAfter?: number };
/** Every way between two stops: the leg's mode switch shows them side by side. */
export type LegOptions = Record<Mode, LegAnswer>;

// Like use-home: answers for this session only, requests in flight shared, re-asked once stale.
const UNKNOWN: LegOptions = { walk: { kind: 'unknown' }, transit: { kind: 'unknown' }, car: { kind: 'unknown' } };
const answers = askOnce(UNKNOWN, (o) => Object.values(o).every((a) => a.kind === 'unknown'));

const ok = (p: LatLng | null): p is LatLng => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
const minute = (ms: number | undefined) => (ms == null ? '' : Math.round(ms / 60_000));
// '' = nothing to ask (no positions); null = no leg.
const keyOf = (l: LegAsk | null) =>
  !l ? null : ok(l.from) && ok(l.to) && Number.isFinite(l.arriveBy)
    ? `${l.from.lat},${l.from.lng}|${l.to.lat},${l.to.lng}|${minute(l.arriveBy)}|${minute(l.leaveAfter)}`
    : '';
type Ask = { key: string | null; args?: { from: LatLng; to: LatLng; arriveBy: number; leaveAfter?: number } };

/** Live answers for an evening's legs, index-aligned: undefined = no leg or still loading (the previous answer stays meanwhile). */
export function useLegs(legs: (LegAsk | null)[]): (LegOptions | undefined)[] {
  const ask = useAction(api.transit.legOptions);
  const keys = legs.map(keyOf);
  // Every leg's key and the action's args as one string: the effect re-runs only when one of them changes.
  // Only the coordinates: the action's validator rejects extra fields (pages pass whole places).
  const plan = JSON.stringify(
    legs.map((l, i): Ask => {
      const key = keys[i];
      return key && l ? { key, args: { from: { lat: l.from!.lat, lng: l.from!.lng }, to: { lat: l.to!.lat, lng: l.to!.lng }, arriveBy: l.arriveBy, leaveAfter: l.leaveAfter } } : { key };
    }),
  );
  // Last shown answer per index, with its key: a changed time between the same two spots keeps it until the new one
  // lands, no flicker. Other spots (a new evening) never inherit it: the engine's estimate shows meanwhile.
  const [shown, setShown] = useState<({ key: string; answer: LegOptions } | undefined)[]>([]);
  const [tick, setTick] = useState(0);

  const asking = keys.some(Boolean);
  useEffect(() => {
    if (!asking) return;
    const t = setInterval(() => setTick((n) => n + 1), answers.FRESH_MS);
    return () => clearInterval(t);
  }, [asking]);

  // `tick` re-asks stale ones.
  useEffect(() => {
    let live = true;
    const asks: Ask[] = JSON.parse(plan);
    const settle = () =>
      live &&
      setShown((s) =>
        asks.map(({ key }, i) => {
          const hit = key ? answers.get(key) : undefined;
          return hit && key ? { key, answer: hit } : s[i];
        }),
      );
    for (const { key, args } of asks) {
      if (!key || !args || answers.fresh(key)) continue;
      answers.ask(key, () => ask({ ...args, guestToken: guestToken() })).then(settle);
    }
    return () => {
      live = false;
    };
  }, [plan, tick, ask]);

  return keys.map((k, i) => (k === null ? undefined : k === '' ? UNKNOWN : (answers.get(k) ?? carried(shown[i], k))));
}

/** The previous answer at this index, only while the leg still runs between the same two spots (key starts "from|to|"). */
const spots = (key: string) => key.split('|').slice(0, 2).join('|');
function carried(prev: { key: string; answer: LegOptions } | undefined, key: string) {
  return prev && spots(prev.key) === spots(key) ? prev.answer : undefined;
}
