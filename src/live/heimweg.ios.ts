import { accentHex, livePaint } from '@/constants/theme';
import { t } from '@/i18n';

import { liveActivityKit } from './activity-kit';
import { BAKED_PLACEHOLDER, HeimwegLayout, type Baked, type HeimwegProps } from './heimweg-activity';
import { isOver, labels, liveUrl, type HeimwegAttributes, type HeimwegState } from './heimweg-core';
import { clearSaved, LIVE_URL, loadSaved, save } from './heimweg-store';

export type { HeimwegAttributes, HeimwegState } from './heimweg-core';

// iOS: a Live Activity through expo-widgets (docs/tech/TRANSIT.md "Live surface (native)").
const tokenListeners = new Set<(token: string) => void>();

const kit = liveActivityKit<HeimwegProps>({
  name: 'Heimweg',
  layout: HeimwegLayout,
  placeholder: BAKED_PLACEHOLDER,
  bake: (title): Baked => ({ t: labels(t), title, tint: accentHex, p: livePaint }),
  savedTitle: () => loadSaved()?.attrs.title,
  onToken: (activityId, token) => {
    if (activityId === loadSaved()?.id) tokenListeners.forEach((cb) => cb(token));
  },
});

/** Freshness: from leaveAt the layout switches to "Jetzt los" by itself (stale), no push needed. */
const staleDate = (s: HeimwegState) => (s.status === 'gone' ? undefined : new Date(s.leaveAt));

export const heimwegSupported = kit.supported;

export async function startHeimweg(attrs: HeimwegAttributes, state: HeimwegState, target?: string): Promise<{ id: string; pushToken?: string; platform: 'ios' }> {
  const activity = await kit.start(attrs.title, state, liveUrl(LIVE_URL, target), staleDate(state));
  const id = activity.getId();
  save({ id, attrs, state, target });
  const pushToken = await kit.firstToken(activity);
  kit.watch(activity);
  return { id, pushToken, platform: 'ios' };
}

export async function endHeimweg(): Promise<void> {
  const saved = loadSaved();
  clearSaved();
  const activity = saved && kit.find(saved.id);
  if (activity) await activity.end('immediate').catch(() => {});
}

export function activeHeimweg(): { id: string; state: HeimwegState } | null {
  const saved = loadSaved();
  if (!saved) return null;
  const activity = kit.find(saved.id);
  // Gone when the user swiped it away, the system ended it, or the departure is past.
  if (!activity || isOver(saved.state, Date.now())) {
    void endHeimweg();
    return null;
  }
  kit.watch(activity);
  return { id: saved.id, state: saved.state };
}

export function onHeimwegPushToken(cb: (token: string) => void): () => void {
  tokenListeners.add(cb);
  activeHeimweg(); // re-attaches the token listener after an app restart
  return () => tokenListeners.delete(cb);
}
