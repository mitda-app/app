// What the phone keeps for a start without reception (docs/tech/SOCIAL.md "Without reception"): the next fixed things,
// the deal that runs and the last ways home. Pure: storage is kept-night-store.ts. Runs under node:test.
import type { FunctionReturnType } from 'convex/server';

import type { api } from '../../convex/_generated/api';
import { isOver, isTonight, planState } from '../../convex/lib/plan.ts';
import { CITY_TZ } from '../../convex/lib/time.ts';
import type { HomeAnswer, LatLng, WayAnswer } from '../../convex/lib/transit';
import type { Fixed, Plan } from '../screens/plans/cards';

type Round = FunctionReturnType<typeof api.rounds.mine>[number];
export type Redemption = NonNullable<FunctionReturnType<typeof api.redemptions.get>>;
/** `at`: when the server said so ("Stand 22:14"). */
export type KeptPlans = { at: number; items: Fixed[] };
export type KeptDeal = { at: number; r: Redemption };
/** A night's last ride from one spot. No home in it: that stays in the keychain (docs/tech/TRANSIT.md "Privacy"). */
export type KeptWay = { at: number; from: string; night: number; departs: number; stop: string; walkMin: number };

const PLANS = 3;
const WAYS = 5;

/** What stands, soonest first: the winners of fixed plans and the rounds I am in, as the Pläne tab puts them together. */
export const fixedOf = (plans: readonly Plan[], rounds: readonly Round[], now: number): Fixed[] =>
  [
    ...plans.flatMap((p): Fixed[] => {
      const w = planState(p, now) === 'fixed' ? p.options.find((o) => o._id === p.winnerId) : undefined;
      return w ? [{ ...w, stops: p.evening?.stops, key: p.token, names: w.voters, people: w.votes }] : [];
    }),
    ...rounds.flatMap((r): Fixed[] => (r.my === 'pending' ? [] : [{ ...r, key: r._id, kind: 'event', _id: r.eventId, deal: null, my: r.my }])),
  ]
    .filter((x) => !x.cancelled && !isOver(x.startsAt, now))
    .sort((a, b) => a.startsAt - b.startsAt)
    .slice(0, PLANS);

/** A claim to activate or a deal being shown: the only ones worth keeping. */
export const running = (r: Pick<Redemption, 'state' | 'claimedUntil' | 'showUntil'>, now: number) =>
  (r.state === 'claimed' && (r.claimedUntil ?? 0) > now) || (r.state === 'live' && r.showUntil > now);

export const spotOf = (p: LatLng) => `${p.lat},${p.lng}`;

/** The kept ways with a new answer for the night of `after`. A failed answer changes nothing; "nothing runs" drops the old one. */
export function withWay(ways: readonly KeptWay[], from: LatLng, after: number, answer: HomeAnswer | WayAnswer, now: number): readonly KeptWay[] {
  if (answer.kind === 'unknown' || answer.kind === 'down' || answer.kind === 'none') return ways;
  const spot = spotOf(from);
  const rest = ways.filter((w) => w.from !== spot || !isTonight(w.night, after, CITY_TZ));
  const last = 'last' in answer ? answer.last : null;
  return last ? [{ at: now, from: spot, night: after, departs: last.departs, stop: last.stop, walkMin: last.walkMin }, ...rest].slice(0, WAYS) : rest;
}

/** Tonight's last ride that has not left yet: from `spot` when it was asked for there, else the newest answer. */
export function wayTonight(ways: readonly KeptWay[], spot: string | undefined, now: number): KeptWay | undefined {
  const open = ways.filter((w) => w.departs > now && isTonight(w.night, now, CITY_TZ));
  return open.find((w) => w.from === spot) ?? open[0];
}

// --- Trust boundary (device storage): another build may have written it. Anything odd is nothing kept. ---
type Loose = Record<string, unknown> | null | undefined;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === 'string';
// Kept in the future: the phone's clock was turned back, which would run a deal's countdown again.
const said = (v: Loose, now: number) => num(v?.at) && v.at <= now;

export function parsePlans(v: unknown, now: number): KeptPlans | null {
  const k = v as Loose;
  if (!said(k, now) || !Array.isArray(k?.items)) return null;
  const items = k.items.filter((x: Loose) => str(x?.key) && str(x?._id) && str(x?.title) && num(x?.startsAt) && num(x?.people) && Array.isArray(x?.names) && Array.isArray(x?.categories) && (x?.stops == null || Array.isArray(x.stops)));
  return items.length ? { at: k.at as number, items } : null;
}

export function parseDeal(v: unknown, now: number): KeptDeal | null {
  const k = v as Loose;
  const r = k?.r as Loose;
  return said(k, now) && str(r?._id) && str(r?.perk) && str(r?.state) && num(r?.groupSize) && num(r?.time) && num(r?.showUntil) && Array.isArray(r?.rules) ? (v as KeptDeal) : null;
}

export const parseWays = (v: unknown, now: number): KeptWay[] =>
  Array.isArray(v) ? v.filter((w: Loose) => said(w, now) && str(w?.from) && num(w?.night) && num(w?.departs) && str(w?.stop) && num(w?.walkMin)) : [];
