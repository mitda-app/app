import { brandPalette } from '@/constants/palette';
import { t } from '@/i18n';

import { liveActivityKit } from './activity-kit';
import { DEAL_BAKED_PLACEHOLDER, DealLayout, type DealBaked, type DealProps } from './deal-activity';
import { DEAL_LIVE_NAME, dealLabels, END_SHOW_MS, type DealLiveState, type DealSaved } from './deal-core';
import { loadDeal, saveDeal } from './deal-store';
import { LIVE_URL } from './heimweg-store';

export type { DealLiveState } from './deal-core';

// iOS: a Live Activity "Deal" through expo-widgets, next to Heimweg's and the round's (own name, so each finds only its own).
const url = (redemptionId: string) => `${LIVE_URL}redeem/${encodeURIComponent(redemptionId)}`;

const kit = liveActivityKit<DealProps>({
  name: DEAL_LIVE_NAME,
  layout: DealLayout,
  placeholder: DEAL_BAKED_PLACEHOLDER,
  // Plum as text: the lighter one on dark and on the island (`dealText`); the tier mark is the deal's plum with its white.
  bake: (title): DealBaked => ({
    t: dealLabels(t),
    title,
    tint: { light: brandPalette.light.dealText, dark: brandPalette.dark.dealText },
    mark: { bg: brandPalette.light.deal, on: brandPalette.light.onDeal },
  }),
  savedTitle: () => loadDeal()?.title,
  // No server updates: every change happens with the app open, and the deadline is in the state.
  onToken: () => {},
});

/** At the deadline the layout says "Eingelöst." / "Abgelaufen." by itself (stale), with the phone locked and the app gone. */
const staleDate = (s: DealLiveState) => new Date(s.until);

export const dealLiveSupported = kit.supported;

export async function startDealLive(redemptionId: string, title: string, state: DealLiveState): Promise<void> {
  const activity = await kit.start(title, state, url(redemptionId), staleDate(state));
  saveDeal({ redemptionId, id: activity.getId(), title, state });
}

export async function updateDealLive(redemptionId: string, state: DealLiveState): Promise<void> {
  const saved = loadDeal();
  const activity = saved?.redemptionId === redemptionId ? kit.find(saved.id) : undefined;
  if (!saved || !activity) return;
  await activity.update(state, staleDate(state));
  saveDeal({ ...saved, state });
}

export async function endDealLive(state?: DealLiveState): Promise<void> {
  const saved = loadDeal();
  const activity = saved && kit.find(saved.id);
  if (!saved || !activity) return;
  if (!state?.end) return activity.end('immediate').catch(() => {});
  await activity.end({ after: new Date(Date.now() + END_SHOW_MS) }, state).catch(() => {});
  saveDeal({ ...saved, state });
}

export function dealLiveShown(redemptionId: string): boolean {
  try {
    const saved = loadDeal();
    return saved?.redemptionId === redemptionId && !!kit.find(saved.id);
  } catch {
    return false;
  }
}

export function dealLiveSaved(): DealSaved | null {
  return loadDeal();
}
