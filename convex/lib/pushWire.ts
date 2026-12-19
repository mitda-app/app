// Push tokens and the wire format of a push to APNs or FCM (sent by convex/pushNative.ts). No imports: tested with node --test.

/** A push in Expo's message format, which every sender builds: to, title, body, data, channelId, sound, priority, _contentAvailable. */
export type PushMessage = { to: string } & Record<string, unknown>;

/** One request to APNs (`pushType` set) or FCM. `to`: the stored token, `device`: the platform's own token. */
export type NativeRequest = { to: string; device: string; pushType?: 'alert' | 'background'; priority?: '10' | '5'; body: string };

/** An Expo push token, as older builds register it (sent through Expo's relay). */
export const isExpoToken = (token: string) => /^Expo(nent)?PushToken\[[^\]]{1,200}\]$/.test(token);
/** The device's own token as later builds register it (src/utils/push.ts): `apns:<hex>` or `fcm:<token>`. */
export const isNativeToken = (token: string) => /^apns:[0-9a-fA-F]{64,200}$/.test(token) || /^fcm:[\w:-]{20,400}$/.test(token);
export const isPushToken = (token: string) => isExpoToken(token) || isNativeToken(token);

const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

/**
 * The push as APNs or FCM wants it, shaped the way Expo's relay delivers it, so expo-notifications hands the app the
 * same `data`: iOS reads it from the payload's `body` key, Android JSON-parses the FCM data's `body` string
 * (`dataString`), and an Android message stays data-only so expo-notifications presents it on the given channel.
 * Null for an Expo token.
 */
export function nativeRequest(m: PushMessage): NativeRequest | null {
  const title = text(m.title);
  const body = text(m.body);
  const data = m.data ?? {};
  const alert = !!(title || body);
  if (m.to.startsWith('apns:')) {
    const aps = alert ? { alert: { title, body }, ...(text(m.sound) && { sound: m.sound }) } : { 'content-available': 1 };
    // Apple rejects priority 10 for a background push.
    return { to: m.to, device: m.to.slice(5), pushType: alert ? 'alert' : 'background', priority: alert ? '10' : '5', body: JSON.stringify({ aps, body: data }) };
  }
  if (m.to.startsWith('fcm:')) {
    const fields = { title, message: body, channelId: text(m.channelId), body: JSON.stringify(data) };
    // HIGH for every push: each one either shows a notification or updates a live one, and NORMAL waits out Doze.
    const message = { token: m.to.slice(4), android: { priority: 'HIGH' }, data: Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) };
    return { to: m.to, device: m.to.slice(4), body: JSON.stringify({ message }) };
  }
  return null;
}

/** FCM says the token is gone (app removed or token rotated): forget it. */
export const fcmGone = (status: number, body: string) => status === 404 || body.includes('"UNREGISTERED"');
