import { livePaint } from '@/constants/theme';
import { t } from '@/i18n';
import { faceFiles } from '@/widgets/feed';

import { liveActivityKit } from './activity-kit';
import { LIVE_URL } from './heimweg-store';
import { ROUND_BAKED_PLACEHOLDER, RoundLayout, type RoundBaked, type RoundProps } from './round-activity';
import { LIVE_NAME, roundLabels, type RoundLiveState, type RoundSaved } from './round-core';
import { loadRound, saveRound } from './round-store';

export type { RoundLiveState } from './round-core';

// iOS: a Live Activity "Runde" through expo-widgets, next to Heimweg's (own name, so each finds only its own).
const tokenListeners = new Set<(roundId: string, token: string) => void>();

const url = (roundId: string) => `${LIVE_URL}r/${encodeURIComponent(roundId)}`;

const kit = liveActivityKit<RoundProps>({
  name: LIVE_NAME,
  layout: RoundLayout,
  placeholder: ROUND_BAKED_PLACEHOLDER,
  bake: (title): RoundBaked => ({ t: roundLabels(t), title, p: livePaint, faces: faceFiles() }),
  savedTitle: () => loadRound()?.title,
  onToken: (activityId, token) => {
    const saved = loadRound();
    if (saved && activityId === saved.id) tokenListeners.forEach((cb) => cb(saved.roundId, token));
  },
});

/** From meetAt the layout switches to "Treffpunkt jetzt" by itself (stale), no push needed. */
const staleDate = (s: RoundLiveState) => new Date(s.meetAt);

export const roundLiveSupported = kit.supported;

export async function startRoundLive(roundId: string, title: string, state: RoundLiveState): Promise<{ activityToken?: string }> {
  const activity = await kit.start(title, state, url(roundId), staleDate(state));
  saveRound({ roundId, id: activity.getId(), title, state });
  const activityToken = await kit.firstToken(activity);
  kit.watch(activity);
  return { activityToken };
}

export async function updateRoundLive(roundId: string, state: RoundLiveState): Promise<void> {
  const saved = loadRound();
  const activity = saved?.roundId === roundId ? kit.find(saved.id) : undefined;
  if (!saved || !activity) return;
  await activity.update(state, staleDate(state));
  saveRound({ ...saved, state });
}

export async function endRoundLive(): Promise<void> {
  const saved = loadRound();
  const activity = saved && kit.find(saved.id);
  if (activity) await activity.end('immediate').catch(() => {});
}

export function roundLiveShown(roundId: string): boolean {
  try {
    const saved = loadRound();
    const activity = saved?.roundId === roundId ? kit.find(saved.id) : undefined;
    if (activity) kit.watch(activity); // re-attaches the token listener after an app restart
    return !!activity;
  } catch {
    return false;
  }
}

export function roundLiveSaved(): RoundSaved | null {
  return loadRound();
}

export function onRoundActivityToken(cb: (roundId: string, token: string) => void): () => void {
  tokenListeners.add(cb);
  return () => tokenListeners.delete(cb);
}

/** Android only: iOS updates come over APNs straight to the activity. */
export async function handleRoundPush(_data: unknown): Promise<boolean> {
  return false;
}
