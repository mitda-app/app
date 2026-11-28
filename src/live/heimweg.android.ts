import * as Notifications from 'expo-notifications';
import { requireOptionalNativeModule } from 'expo';

import { t } from '@/i18n';

import { HeimwegLive } from '../../modules/heimweg-live';
import { androidSpec, isOver, parseHeimwegPush, type HeimwegAttributes, type HeimwegState } from './heimweg-core';
import { clearSaved, hm, LIVE_URL, loadSaved, save } from './heimweg-store';

export type { HeimwegAttributes, HeimwegState } from './heimweg-core';

// Android: an ongoing notification with a system countdown, promoted to a Live Update on Android 16+
// (modules/heimweg-live). Remote updates: the Expo push data message `{ type: 'heimweg', state }` runs the task below.
const TASK = 'heimweg-push';

const post = (attrs: HeimwegAttributes, state: HeimwegState, onlyIfActive: boolean) =>
  HeimwegLive?.show(JSON.stringify(androidSpec(attrs, state, { t, hm, now: Date.now(), url: LIVE_URL })), onlyIfActive) ?? false;

// Runs in foreground, background and (headless) after the app was killed. Must be defined when this module loads,
// so the root layout imports `@/live/heimweg`.
// Only where the native parts exist (not in Expo Go or a build from before them): importing them would throw.
if (HeimwegLive && requireOptionalNativeModule('ExpoTaskManager')) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module exists
  const TaskManager = require('expo-task-manager') as typeof import('expo-task-manager');
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data }) => {
    if (!data || 'actionIdentifier' in data) return;
    const msg = parseHeimwegPush(data.data);
    if (!msg) return;
    if ('end' in msg) return endHeimweg();
    await updateHeimweg(msg.state);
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

/** Android 16+: whether it shows as a Live Update (status bar chip, top of the shade). Additive, not in the contract. */
export function heimwegPromoted(): boolean {
  try {
    return HeimwegLive?.promoted() ?? false;
  } catch {
    return false;
  }
}

export async function startHeimweg(attrs: HeimwegAttributes, state: HeimwegState): Promise<{ id: string; pushToken?: string; platform: 'android' }> {
  // One notification id, so posting replaces any old one.
  const id = `heimweg-${Date.now()}`;
  if (!post(attrs, state, false)) throw new Error('Heimweg notification unavailable');
  save({ id, attrs, state });
  return { id, platform: 'android' };
}

export async function updateHeimweg(state: HeimwegState): Promise<void> {
  const saved = loadSaved();
  if (!saved) return;
  // A notification the user dismissed stays dismissed (Live Update rule): then this is the end.
  if (post(saved.attrs, state, true)) save({ ...saved, state });
  else clearSaved();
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

/** Android has no per-activity token: the server uses the device's Expo push token. */
export function onHeimwegPushToken(_cb: (token: string) => void): () => void {
  return () => {};
}

export function onHeimwegPushToStartToken(_cb: (token: string) => void): () => void {
  return () => {};
}
