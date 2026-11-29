// The live surface of a round on the night (docs/tech/SOCIAL.md "Live surface"): iOS Live Activity "Runde", Android
// ongoing notification. Pure: the state the server pushes and the client shows. Labels live on the device.
import type { Say } from './social.ts';
import { HOUR } from './time.ts';

/** What changes during the night. The event's title and the sign are baked in on the device. */
export type RoundLiveState = {
  meetAt: number;
  /** 'entrance' | 'bar' | 'place' (MEET_SPOTS). */
  spot: string;
  /** The pre-drink place's name, for 'place'. */
  spotName?: string;
  /** First names of who said "Bin da", in that order, at most six. */
  here: string[];
  /** Everyone in the round, host included. */
  total: number;
  /** The newest quick message, for the line under the countdown. */
  last?: { name: string; say: Say };
  /** 'off': the round was cancelled or you left it; the surface ends. */
  status: 'on' | 'off';
};

export const LIVE_NAME = 'Runde';
/** The surface goes 3 hours after the meeting time. */
export const liveEndsAt = (s: Pick<RoundLiveState, 'meetAt'>) => s.meetAt + 3 * HOUR;
/** Starts at most 3 hours before the meeting time: earlier, a countdown on the lock screen is noise. */
export const liveWindow = (meetAt: number, now: number) => now >= meetAt - 3 * HOUR && now < liveEndsAt({ meetAt });

/** The APNs payload for one update or the end, as convex/lib/reminder.ts builds Heimweg's. */
export function roundLivePayload(state: RoundLiveState, now: number) {
  const end = state.status === 'off' || now >= liveEndsAt(state);
  return {
    aps: {
      timestamp: Math.floor(now / 1000),
      event: end ? 'end' : 'update',
      'content-state': { name: LIVE_NAME, props: JSON.stringify(state) },
      // Stale at the meeting time, so the layout turns to "Treffpunkt jetzt" by itself; after it, at the end.
      ...(end ? { 'dismissal-date': Math.floor(now / 1000) } : { 'stale-date': Math.floor((now < state.meetAt ? state.meetAt : liveEndsAt(state)) / 1000) }),
    },
  };
}

/** The Android push data message: `{ type: 'round', roundId, state }`. Null for anything else. */
export function parseRoundPush(data: unknown): { roundId: string; state: RoundLiveState } | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  // Expo hands data through as an object, but some paths stringify it.
  const raw = typeof d.body === 'string' ? safe(d.body) : d;
  if (!raw || raw.type !== 'round' || typeof raw.roundId !== 'string') return null;
  const state = (typeof raw.state === 'string' ? safe(raw.state) : raw.state) as RoundLiveState | null;
  if (!state || typeof state.meetAt !== 'number' || !Array.isArray(state.here) || typeof state.total !== 'number') return null;
  return { roundId: raw.roundId, state };
}

function safe(s: string): Record<string, unknown> | null {
  try {
    const v = JSON.parse(s) as unknown;
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
