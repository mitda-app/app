import { Platform } from 'react-native';

import { brandPalette } from '@/constants/palette';
import { t } from '@/i18n';

import { hasSlot, HeimwegLive } from '../../modules/heimweg-live';
import { dealAndroidSpec, type DealLiveState, type DealSaved } from './deal-core';
import { loadDeal, saveDeal } from './deal-store';
import { LIVE_URL } from './heimweg-store';

export type { DealLiveState } from './deal-core';

// Android: the deal's ongoing notification in the "deal" slot of modules/heimweg-live (own id and channel, so it can
// show next to a Heimweg and a round). No remote updates: the system removes it at the deadline (`timeoutAt`).
const SLOT = 'deal';

const post = (redemptionId: string, title: string, state: DealLiveState, onlyIfActive: boolean) =>
  HeimwegLive!.show(JSON.stringify(dealAndroidSpec(redemptionId, title, state, { t, now: Date.now(), scheme: LIVE_URL, color: brandPalette.light.deal })), onlyIfActive);

export function dealLiveSupported(): boolean {
  try {
    // Below Android 8 the system has no notification timeout, and this slot has no alarm: it would count past its deadline.
    return Number(Platform.Version) >= 26 && hasSlot(SLOT) && HeimwegLive!.enabled();
  } catch {
    return false;
  }
}

export async function startDealLive(redemptionId: string, title: string, state: DealLiveState): Promise<void> {
  if (!hasSlot(SLOT) || !post(redemptionId, title, state, false)) throw new Error('Deal notification unavailable');
  saveDeal({ redemptionId, id: '', title, state });
}

export async function updateDealLive(redemptionId: string, state: DealLiveState): Promise<void> {
  const saved = loadDeal();
  if (!saved || saved.redemptionId !== redemptionId || !hasSlot(SLOT)) return;
  // A notification the user dismissed stays dismissed (Live Update rule).
  if (post(redemptionId, saved.title, state, true)) saveDeal({ ...saved, state });
}

export async function endDealLive(state?: DealLiveState): Promise<void> {
  if (!hasSlot(SLOT)) return;
  const saved = loadDeal();
  if (state?.end && saved) return updateDealLive(saved.redemptionId, state);
  HeimwegLive!.cancel(SLOT);
}

export function dealLiveShown(redemptionId: string): boolean {
  try {
    return hasSlot(SLOT) && loadDeal()?.redemptionId === redemptionId && HeimwegLive!.isActive(SLOT);
  } catch {
    return false;
  }
}

export function dealLiveSaved(): DealSaved | null {
  return loadDeal();
}
