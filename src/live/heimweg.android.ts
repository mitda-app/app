import * as Notifications from 'expo-notifications';
import { requireOptionalNativeModule } from 'expo';

import { accentHex } from '@/constants/theme';
import { t } from '@/i18n';
import { formatTime } from '@/utils/format';
import { store } from '@/utils/guest';
import { CREW_KEY, parseCrewPush, writeCrew, type CrewSaved } from '@/widgets/feed';

import { HeimwegLive } from '../../modules/heimweg-live';
import { androidSpec, isOver, liveUrl, parseHeimwegPush, sameReminder, startable, type HeimwegAttributes, type HeimwegState } from './heimweg-core';
import { heimwegRefs, saveRef } from './heimweg-refs';
import { clearSaved, LIVE_URL, loadSaved, save } from './heimweg-store';
import { handleRoundPush } from './round-live';

export type { HeimwegAttributes, HeimwegState } from './heimweg-core';

// Android: an ongoing notification with a system countdown, promoted to a Live Update on Android 16+
// (modules/heimweg-live). Remote updates: the Expo push data message `{ type: 'heimweg', state }` runs the task below.
const TASK = 'heimweg-push';

const post = (attrs: HeimwegAttributes, state: HeimwegState, onlyIfActive: boolean, target?: string) =>
  HeimwegLive?.show(JSON.stringify(androidSpec(attrs, state, { t, hm: formatTime, now: Date.now(), url: liveUrl(LIVE_URL, target), color: accentHex.light })), onlyIfActive) ?? false;

// Runs in foreground, background and (headless) after the app was killed. Must be defined when this module loads,
// so the root layout imports `@/live/heimweg`.
// Only where the native parts exist (not in Expo Go or a build from before them): importing them would throw.
if (HeimwegLive && requireOptionalNativeModule('ExpoTaskManager')) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module exists
  const TaskManager = require('expo-task-manager') as typeof import('expo-task-manager');
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data }) => {
    if (!data || 'actionIdentifier' in data) return;
    // One notifications task for the app: a round's live data (round-live.android.ts) goes there.
    if (await handleRoundPush(data.data).catch(() => false)) return;
    // And the Crew widget's who-is-out (convex/crew.ts pushWidget), as on iOS (src/widgets/index.ios.ts).
    const out = parseCrewPush(data.data);
    if (out) {
      const saved = store.json<CrewSaved>(CREW_KEY, { plans: [], crew: true });
      if (saved.authed !== false) writeCrew(out, saved, Date.now(), Date.now());
      return;
    }
    const msg = parseHeimwegPush(data.data);
    if (!msg) return;
    if ('end' in msg) return endHeimweg();
    if (!msg.go) return updateHeimweg(msg.state, msg.target);
    // Time to leave. The live notification says so itself (its alarm switched it); where it is not up for this
    // reminder (never started, swiped away, or it shows another reminder's way), a plain one does. It opens the page's
    // way home, like the reminder's other pushes (src/utils/push.ts).
    if (HeimwegLive?.isActive() && sameReminder(loadSaved()?.target, msg.target)) return updateHeimweg(msg.state, msg.target);
    await Notifications.scheduleNotificationAsync({
      content: { title: msg.go.title, body: msg.go.body, data: msg.target ? { url: `${msg.target}?heim=1` } : {} },
      trigger: { channelId: 'default' },
    });
  });
  Notifications.registerTaskAsync(TASK).catch(() => {});
}

export function heimwegSupported(): boolean {
  try {
    return HeimwegLive?.enabled() ?? false;
  } catch {
    return false;
  }
}

export async function startHeimweg(attrs: HeimwegAttributes, state: HeimwegState, target?: string): Promise<{ id: string; pushToken?: string; platform: 'android' }> {
  // One notification id, so posting replaces any old one.
  const id = `heimweg-${Date.now()}`;
  if (!post(attrs, state, false, target)) throw new Error('Heimweg notification unavailable');
  save({ id, attrs, state, target });
  return { id, platform: 'android' };
}

/** A state from the server (`target`: the page of the reminder it is for; older backends send none). */
async function updateHeimweg(state: HeimwegState, target?: string): Promise<void> {
  const saved = loadSaved();
  if (saved) {
    // One Heimweg at a time: another reminder's state never lands in the one that is showing.
    if (!sameReminder(saved.target, target)) return;
    // A notification the user dismissed stays dismissed (Live Update rule): then this is the end.
    if (post(saved.attrs, state, true, saved.target)) save({ ...saved, state });
    else clearSaved();
    return;
  }
  // None showing: start it from the push, with what the reminder kept when it was set (title, home label). Once per
  // reminder (`activity`), so one that was swiped away stays away; "nothing runs" is the visible push's news.
  const ref = target ? heimwegRefs.get()[target] : undefined;
  if (!target || !ref?.title || ref.home === undefined || ref.activity || state.status === 'gone' || !startable(state, Date.now())) return;
  const { id } = await startHeimweg({ title: ref.title, home: ref.home }, state, target);
  saveRef(target, { ...ref, activity: id });
}

export async function endHeimweg(): Promise<void> {
  clearSaved();
  HeimwegLive?.cancel();
}

export function activeHeimweg(): { id: string; state: HeimwegState } | null {
  const saved = loadSaved();
  if (!saved) return null;
  if (!HeimwegLive?.isActive() || isOver(saved.state, Date.now())) {
    void endHeimweg();
    return null;
  }
  return { id: saved.id, state: saved.state };
}

/** Android has no per-activity token: the server uses the device's push token. */
export function onHeimwegPushToken(_cb: (token: string) => void): () => void {
  return () => {};
}
