import { useConvexAuth, useMutation } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { CHANNEL, PUSH_KINDS } from '@convex/lib/pushKinds';
import { t } from '@/i18n';

// Push (docs/design/SYSTEM_INTEGRATION.md, convex/notify.ts). Native only: on web every function here does nothing.
const os = process.env.EXPO_OS;

type Platform = 'ios' | 'android';

// A push that arrives while the app is open still shows as a banner (data-only pushes, like Heimweg's, carry no text and stay silent).
// Android shows no heads-up banner without `shouldPlaySound`.
if (os === 'ios' || os === 'android') {
  Notifications.setNotificationHandler({
    handleNotification: async ({ request: { content } }) => {
      const show = !!(content.title || content.body);
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show && os === 'android', shouldSetBadge: false };
    },
  });
}

// The channels this build makes: sent with the token, so the server names a channel only where it exists (convex/notify.ts).
const CHANNELS = [CHANNEL.default, ...PUSH_KINDS.map((kind) => CHANNEL[kind])];
// Ids of builds before 1.45. Nothing was ever sent on them, and Android lists channels by id: the new ids sort in the settings' order.
const OLD_CHANNELS = ['drop', 'plans', 'places'];

let made: Promise<unknown> | undefined;
/**
 * Android channels, one per kind of push with the names of Einstellungen → Mitteilungen (SYSTEM_INTEGRATION.md), made
 * when <Push /> mounts so they exist before the permission prompt on Android 13+. `default` is for what has no switch.
 * Once per start: <Push /> and the token both ask for them.
 */
async function ensureChannels() {
  if (os !== 'android') return;
  const make = (id: string, name: string, description: string) => Notifications.setNotificationChannelAsync(id, { name, description, importance: AndroidImportance.DEFAULT });
  made ??= Promise.all([
    make(CHANNEL.default, t('push.default.name'), t('push.default.hint')),
    ...PUSH_KINDS.map((kind) => make(CHANNEL[kind], t(`notifications.${kind}.label`), t(`notifications.${kind}.hint`))),
    ...OLD_CHANNELS.map((id) => Notifications.deleteNotificationChannelAsync(id)),
  ]).catch(() => {
    made = undefined; // the next call tries again
  });
  await made;
}
// Set by <Push /> while someone is signed in, so the plain functions below work from any screen.
let register: ((args: { token: string; platform: Platform; channels?: string[] }) => Promise<null>) | undefined;
const channels = os === 'android' ? CHANNELS : undefined;
let remove: ((args: { token: string }) => Promise<null>) | undefined;
let token: string | undefined;

// The device's own token, sent to straight from the server (convex/pushNative.ts), marked with where it goes.
async function nativeToken() {
  await ensureChannels();
  const { type, data } = await Notifications.getDevicePushTokenAsync();
  token = `${type === 'ios' ? 'apns' : 'fcm'}:${data}`;
  return token;
}

/**
 * This phone's push token, asking for the permission first; also for guests (the night reminder, TRANSIT.md).
 * Undefined on the web or when notifications are not allowed. Throws when the token can't be fetched.
 */
export async function devicePushToken(): Promise<string | undefined> {
  if (os !== 'ios' && os !== 'android') return;
  if (!(await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted) return;
  const next = await nativeToken();
  register?.({ token: next, platform: os, channels }).catch(() => {});
  return next;
}

/** This phone's push token, only when notifications are already allowed (never asks). Throws when it can't be fetched. */
export async function grantedPushToken(): Promise<string | undefined> {
  if (os !== 'ios' && os !== 'android') return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  return token ?? nativeToken();
}

/**
 * Sends this phone's push token to the server if notifications are allowed and someone is signed in.
 * Never asks for the permission and never throws: call it on app start and right after a permission prompt said yes.
 */
export async function syncPushToken() {
  if ((os !== 'ios' && os !== 'android') || !register) return;
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await register?.({ token: await nativeToken(), platform: os, channels });
  } catch (e) {
    console.warn('push registration failed', e);
  }
}

/** Call BEFORE signing out or deleting the account: afterwards the server no longer lets this session remove the token. */
export async function forgetPushToken() {
  if (!token || !remove) return;
  await remove({ token }).catch(() => {});
  token = undefined;
}

/** Only paths inside the app: "/drop", never "//other.site" or "https://…". */
const pushPath = (url: unknown) => (typeof url === 'string' && /^\/(?![/\\])/.test(url) ? url : undefined);

/**
 * Mounted once in the root layout (native only): keeps the token registered while signed in and opens `data.url`
 * of a tapped notification, also when the tap started the app. Renders nothing.
 */
export function Push() {
  const { isAuthenticated } = useConvexAuth();
  const registerToken = useMutation(api.notify.registerPushToken);
  const removeToken = useMutation(api.notify.removePushToken);
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    ensureChannels();
  }, []);

  useEffect(() => {
    register = isAuthenticated ? registerToken : undefined;
    remove = removeToken;
    if (isAuthenticated) syncPushToken();
  }, [isAuthenticated, registerToken, removeToken]);

  useEffect(() => {
    // "Gut heimgekommen?" is answered by <HomeNudge /> (src/live/home-nudge.tsx), which needs the toast.
    if (response?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER || response.notification.request.content.data?.home) return;
    const path = pushPath(response.notification.request.content.data?.url);
    // Cleared, so the same tap doesn't open the screen again on the next start.
    Notifications.clearLastNotificationResponse();
    if (path) router.push(path as Href);
  }, [response, router]);

  return null;
}
