// Shake to shuffle (src/hooks/use-shake.ts): a deliberate shake is a few hard jolts close together. Walking, a bump in
// the tram or putting the phone down is one jolt at most, and stays far below the force.
/** Acceleration in g (1 = the phone at rest) a reading must pass to count as a jolt. */
export const SHAKE_FORCE = 2.2;
/** Jolts closer than this are one jolt (the same swing seen by several readings). */
export const SHAKE_GAP_MS = 120;
/** This many jolts inside the window are a shake. */
export const SHAKE_JOLTS = 3;
export const SHAKE_WINDOW_MS = 1000;
/** After a shake, the next one counts only after this long: one shake, one shuffle. */
export const SHAKE_REST_MS = 1500;

export type ShakeState = { jolts: number[]; rest: number };
export const calm: ShakeState = { jolts: [], rest: 0 };

/** One accelerometer reading (in g) at `now`: the new state, and whether it completed a shake. */
export function shakeStep(state: ShakeState, x: number, y: number, z: number, now: number) {
  if (now < state.rest || Math.hypot(x, y, z) < SHAKE_FORCE) return { state, shake: false };
  const last = state.jolts.at(-1);
  if (last !== undefined && now - last < SHAKE_GAP_MS) return { state, shake: false };
  const jolts = [...state.jolts.filter((t) => now - t < SHAKE_WINDOW_MS), now];
  return jolts.length >= SHAKE_JOLTS ? { state: { jolts: [], rest: now + SHAKE_REST_MS }, shake: true } : { state: { jolts, rest: 0 }, shake: false };
}
