// Picking and timing an evening's legs from the live answers (docs/tech/SURPRISE_ME.md "v3"). Pure, tested in legs.test.ts.
import type { LegAnswer, Mode } from '@convex/lib/transit';
// Relative, with the extension, so the test runs under plain node.
import { MIN } from '../../../convex/lib/time.ts';

type Ok = Extract<LegAnswer, { kind: 'ok' }>;
type Options = Record<Mode, LegAnswer>;

const SHORT_WALK = 12; // minutes: always walk
const LONG_WALK = 30; // minutes: never pick a walk longer than this on its own
const WALK_SLACK = 5; // walking may take this much longer than the ride and still win

const ok = (a: LegAnswer | undefined): Ok | null => (a?.kind === 'ok' ? a : null);

/**
 * The smartest way to the next stop: a short walk; else whichever of walking and the ride arrives in time, the walk when
 * it is at most 5 min slower; the car only when neither works. `fallback` (the engine's estimate) while nothing is known.
 */
export function smartMode(o: Options | undefined, arriveBy: number, fallback: Mode): Mode {
  const walk = ok(o?.walk);
  const ride = ok(o?.transit);
  const car = ok(o?.car);
  if (!walk && !ride && !car) return fallback;
  if (walk && walk.minutes <= SHORT_WALK) return 'walk';
  const fits = (a: Ok | null) => !!a && a.arrives <= arriveBy;
  const walkable = walk && walk.minutes <= LONG_WALK ? walk : null;
  if (walkable && ride) {
    if (fits(walkable) !== fits(ride)) return fits(walkable) ? 'walk' : 'transit';
    return walkable.minutes <= ride.minutes + WALK_SLACK ? 'walk' : 'transit';
  }
  if (walkable && (fits(walkable) || !car)) return 'walk';
  if (ride && (fits(ride) || !car)) return 'transit';
  return car ? 'car' : walk ? 'walk' : fallback;
}

/**
 * When the group really gets to a stop on this leg. A place moves to the arrival (on the next 5 minutes): its start is
 * ours to choose. An event keeps its start, and `late` says by how many minutes it is missed.
 */
export function arrival(answer: LegAnswer | undefined, at: number, kind: 'event' | 'place'): { at: number; late: number } {
  const a = ok(answer);
  if (!a || a.arrives <= at) return { at, late: 0 };
  if (kind === 'place') return { at: Math.ceil(a.arrives / (5 * MIN)) * 5 * MIN, late: 0 };
  return { at, late: Math.ceil((a.arrives - at) / MIN) };
}
