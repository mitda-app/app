import Constants from 'expo-constants';

import { savedCity } from '@/hooks/use-city';
import { countingOn, forgetInstall } from '@/utils/counting';
import { deviceId } from '@/utils/device';
import { CONVEX_HTTP as SITE } from '@/utils/origins';

/** A beat at most this often, unless forced. */
export const PULSE_EVERY = 10 * 60_000;
let last = 0;

/**
 * "This install is here" (docs/tech/NUMBERS.md): which device, platform, version and region, and with the access token
 * whether it has an account. At most one per `PULSE_EVERY`; `force` sends anyway (the signed-in state changed).
 * Fire and forget: never throws, nothing to await.
 */
export function pulse(accessToken: string | null, force = false): void {
  const now = Date.now();
  if (!force && now - last < PULSE_EVERY) return;
  last = now;
  // "Nutzung mitzählen" is off: no beat; an objection the server has not heard yet goes out instead.
  if (!countingOn()) return forgetInstall();
  try {
    fetch(`${SITE}/pulse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify({ deviceId: deviceId(), platform: process.env.EXPO_OS ?? 'unknown', version: Constants.expoConfig?.version ?? 'unknown', city: savedCity() }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // No fetch, no storage, no base URL: a missing beat is fine.
  }
}
