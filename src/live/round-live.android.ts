import { accentHex } from '@/constants/theme';
import { t } from '@/i18n';
import { formatTime } from '@/utils/format';

import { HeimwegLive } from '../../modules/heimweg-live';
import { LIVE_URL } from './heimweg-store';
import { parseRoundData, roundAndroidSpec, type RoundLiveState, type RoundSaved } from './round-core';
import { loadRound, saveRound } from './round-store';

export type { RoundLiveState } from './round-core';

// Android: the round's ongoing notification in the "round" slot of modules/heimweg-live (own id and channel, so it
// can show next to a Heimweg). Remote updates: `{ type: 'round', roundId, state }` through the push task in heimweg.android.ts.
const SLOT = 'round';

/** Builds before slots have no `slots()`: there `isActive('round')` / `cancel('round')` would act on the Heimweg. */
function hasSlot(): boolean {
  try {
    return !!HeimwegLive?.slots?.().includes(SLOT);
  } catch {
    return false;
  }
}

const post = (roundId: string, title: string, state: RoundLiveState, onlyIfActive: boolean) =>
  HeimwegLive!.show(JSON.stringify(roundAndroidSpec(roundId, title, state, { t, hm: formatTime, now: Date.now(), scheme: LIVE_URL, color: accentHex.light })), onlyIfActive);

export function roundLiveSupported(): boolean {
  try {
    return hasSlot() && HeimwegLive!.enabled();
  } catch {
    return false;
  }
}

export async function startRoundLive(roundId: string, title: string, state: RoundLiveState): Promise<{ activityToken?: string }> {
  if (!hasSlot() || !post(roundId, title, state, false)) throw new Error('Round notification unavailable');
  saveRound({ roundId, id: '', title, state });
  return {};
}

export async function updateRoundLive(roundId: string, state: RoundLiveState): Promise<void> {
  const saved = loadRound();
  if (!saved || saved.roundId !== roundId || !hasSlot()) return;
  // A notification the user dismissed stays dismissed (Live Update rule).
  if (post(roundId, saved.title, state, true)) saveRound({ ...saved, state });
}

export async function endRoundLive(): Promise<void> {
  if (hasSlot()) HeimwegLive!.cancel(SLOT);
}

export function roundLiveShown(roundId: string): boolean {
  try {
    return hasSlot() && loadRound()?.roundId === roundId && HeimwegLive!.isActive(SLOT);
  } catch {
    return false;
  }
}

export function roundLiveSaved(): RoundSaved | null {
  return loadRound();
}

/** Android has no per-activity token: the server uses the device's Expo push token. */
export function onRoundActivityToken(_cb: (roundId: string, token: string) => void): () => void {
  return () => {};
}

export async function handleRoundPush(data: unknown): Promise<boolean> {
  const msg = parseRoundData(data);
  if (!msg) return false;
  if (loadRound()?.roundId !== msg.roundId) return true;
  if (msg.state.status === 'off') await endRoundLive();
  else await updateRoundLive(msg.roundId, msg.state);
  return true;
}
