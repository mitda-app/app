import { requireOptionalNativeModule } from 'expo';
import type { LiveActivity, LiveActivityFactory } from 'expo-widgets';

import { t } from '@/i18n';

import { HeimwegLive } from '../../modules/heimweg-live';
import { BAKED_PLACEHOLDER, HeimwegLayout, type Baked, type HeimwegProps } from './heimweg-activity';
import { isOver, labels, LIVE_TINT, type HeimwegAttributes, type HeimwegState } from './heimweg-core';
import { clearSaved, LIVE_URL, loadSaved, save } from './heimweg-store';

export type { HeimwegAttributes, HeimwegState } from './heimweg-core';

// An app built before expo-widgets was added has no ExpoWidgets module, and importing the package throws on load:
// load it only when it's there, otherwise every function below acts as "not supported".
// eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module exists
const widgets = requireOptionalNativeModule('ExpoWidgets') ? (require('expo-widgets') as typeof import('expo-widgets')) : undefined;
const { createLiveActivity, addPushToStartTokenListener } = widgets ?? {};

// iOS: a Live Activity through expo-widgets (docs/tech/TRANSIT.md "Live surface (native)").
const NAME = 'Heimweg';
const TOKEN_WAIT_MS = 3000;
const tokenListeners = new Set<(token: string) => void>();

/**
 * The widget runtime can't import i18n or the theme, and a server push carries only the state. So the strings,
 * the event name and the tint go into the layout source itself: babel turned `HeimwegLayout` into a string
 * ('widget' directive), and the placeholder literal in it becomes this JSON. Re-registering replaces the stored layout.
 */
function register(title: string): LiveActivityFactory<HeimwegProps> {
  const source = HeimwegLayout as unknown;
  if (typeof source !== 'string') throw new Error('Heimweg layout was not compiled as a widget');
  const baked: Baked = { t: labels(t), title, tint: LIVE_TINT };
  const layout = source.replace(new RegExp(`(["'])${BAKED_PLACEHOLDER}\\1`), () => JSON.stringify(baked));
  if (layout === source) throw new Error('Heimweg layout placeholder not found');
  return createLiveActivity!(NAME, layout as unknown as typeof HeimwegLayout);
}

let factory: LiveActivityFactory<HeimwegProps> | undefined;
function getFactory(title?: string) {
  if (title !== undefined || !factory) factory = register(title ?? loadSaved()?.attrs.title ?? '');
  return factory;
}

const instances = () => (HeimwegLive && widgets ? getFactory().getInstances() : []);
const find = (id: string) => instances().find((a) => a.getId() === id);

const watched = new Set<string>();
function watch(activity: LiveActivity<HeimwegProps>) {
  const id = activity.getId();
  if (watched.has(id)) return;
  watched.add(id);
  activity.addPushTokenListener(({ activityId, pushToken }) => {
    if (activityId === loadSaved()?.id) tokenListeners.forEach((cb) => cb(pushToken));
  });
}

/** Freshness: from leaveAt the layout switches to "Jetzt los" by itself (stale), no push needed. */
const staleDate = (s: HeimwegState) => (s.status === 'gone' ? undefined : new Date(s.leaveAt));

export function heimwegSupported(): boolean {
  try {
    return (!!widgets && HeimwegLive?.enabled()) ?? false;
  } catch {
    return false;
  }
}

export async function startHeimweg(attrs: HeimwegAttributes, state: HeimwegState): Promise<{ id: string; pushToken?: string; platform: 'ios' }> {
  // One at a time: end every Heimweg, also ones left over from an earlier install or crash.
  await Promise.all(instances().map((a) => a.end('immediate').catch(() => {})));
  const activity = getFactory(attrs.title).start(state, LIVE_URL, staleDate(state));
  const id = activity.getId();
  save({ id, attrs, state });
  // ActivityKit hands out the update token shortly after the start; wait a moment so the caller usually gets it.
  const pushToken = await new Promise<string | undefined>((resolve) => {
    const timer = setTimeout(() => done(undefined), TOKEN_WAIT_MS);
    const sub = activity.addPushTokenListener((e) => done(e.pushToken));
    function done(token: string | undefined) {
      clearTimeout(timer);
      sub.remove();
      resolve(token);
    }
    activity.getPushToken().then((token) => token && done(token), () => {});
  });
  watch(activity);
  return { id, pushToken, platform: 'ios' };
}

export async function updateHeimweg(state: HeimwegState): Promise<void> {
  const saved = loadSaved();
  const activity = saved && find(saved.id);
  if (!saved || !activity) return;
  await activity.update(state, staleDate(state));
  save({ ...saved, state });
}

export async function endHeimweg(): Promise<void> {
  const saved = loadSaved();
  clearSaved();
  const activity = saved && find(saved.id);
  if (activity) await activity.end('immediate').catch(() => {});
}

export function activeHeimweg(): { id: string; state: HeimwegState } | null {
  const saved = loadSaved();
  if (!saved) return null;
  const activity = find(saved.id);
  // Gone when the user swiped it away, the system ended it, or the departure is past.
  if (!activity || isOver(saved.state, Date.now())) {
    void endHeimweg();
    return null;
  }
  watch(activity);
  return { id: saved.id, state: saved.state };
}

export function onHeimwegPushToken(cb: (token: string) => void): () => void {
  tokenListeners.add(cb);
  activeHeimweg(); // re-attaches the token listener after an app restart
  return () => tokenListeners.delete(cb);
}

/**
 * iOS 17.2+: the app-wide push-to-start token, so the server can start a Heimweg while the app is closed.
 * Not part of the lead contract (additive). The layout shown is the one registered last on this device.
 */
export function onHeimwegPushToStartToken(cb: (token: string) => void): () => void {
  if (!HeimwegLive || !addPushToStartTokenListener) return () => {};
  getFactory();
  const sub = addPushToStartTokenListener((e) => cb(e.activityPushToStartToken));
  return () => sub.remove();
}

/** Android only. */
export function heimwegPromoted(): boolean {
  return false;
}
