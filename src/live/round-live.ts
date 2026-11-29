// Round live surface: iOS Live Activity "Runde" (round-live.ios.ts), Android ongoing notification in its own slot
// (round-live.android.ts). This file is the web build and the types: nothing runs on the web.
// Driven by <RoundLiveSync /> (round-live-sync.tsx); the server updates it while the app is closed (convex/rounds.ts `sendLive`).
import type { RoundLiveState, RoundSaved } from './round-core';

export type { RoundLiveState } from './round-core';

/** iOS: Live Activities allowed. Android: notifications allowed and a build whose native module has the round slot. */
export function roundLiveSupported(): boolean {
  return false;
}

/** Shows the surface for this round (replacing another round's). iOS: `activityToken` when ActivityKit handed it out in time. */
export async function startRoundLive(_roundId: string, _title: string, _state: RoundLiveState): Promise<{ activityToken?: string }> {
  throw new Error('Round live surface is not available on the web');
}

/** Updates the surface if it is still showing this round. */
export async function updateRoundLive(_roundId: string, _state: RoundLiveState): Promise<void> {}

export async function endRoundLive(): Promise<void> {}

/** Whether the surface for this round is showing right now (false once the user swiped it away). */
export function roundLiveShown(_roundId: string): boolean {
  return false;
}

/** The last round this device started a surface for, also after it ended. */
export function roundLiveSaved(): RoundSaved | null {
  return null;
}

/** iOS: the APNs update token of the running activity; it can arrive late or rotate. */
export function onRoundActivityToken(_cb: (roundId: string, token: string) => void): () => void {
  return () => {};
}

/** Android push task (heimweg.android.ts): handles `{ type: 'round' }` data. True when it was a round message. */
export async function handleRoundPush(_data: unknown): Promise<boolean> {
  return false;
}
