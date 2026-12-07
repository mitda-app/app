// Deal live surface: iOS Live Activity "Deal" (deal-live.ios.ts), Android ongoing notification in its own slot
// (deal-live.android.ts). This file is the web build and the types: nothing runs on the web.
// Driven by the redeem screen (`useDealLive` in deal-live-sync.tsx). Local only: no server update, the deadline is in the state.
import type { DealLiveState, DealSaved } from './deal-core';

export type { DealLiveState } from './deal-core';

/** iOS: Live Activities allowed. Android: notifications allowed and a build whose native module has the deal slot. */
export function dealLiveSupported(): boolean {
  return false;
}

/** Shows the surface for this redemption, replacing any other deal's: only the newest runs. */
export async function startDealLive(_redemptionId: string, _title: string, _state: DealLiveState): Promise<void> {
  throw new Error('Deal live surface is not available on the web');
}

/** Updates the surface if it is still showing this redemption. */
export async function updateDealLive(_redemptionId: string, _state: DealLiveState): Promise<void> {}

/** With a state that has an `end`: shows "Eingelöst." / "Abgelaufen." for a moment, then it goes. Without: gone at once. */
export async function endDealLive(_state?: DealLiveState): Promise<void> {}

/** Whether the surface for this redemption is showing right now (false once the user swiped it away). */
export function dealLiveShown(_redemptionId: string): boolean {
  return false;
}

/** The last redemption this device started a surface for, also after it ended. */
export function dealLiveSaved(): DealSaved | null {
  return null;
}
