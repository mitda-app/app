import * as AppIntegrity from '@expo/app-integrity';
import { api } from '@convex/_generated/api';
import type { ConvexReactClient } from 'convex/react';
import { DAY } from '@convex/lib/time';

import { deviceId } from './device';
import { store } from './guest';

const REATTEST_MS = 30 * DAY; // matches convex/attest.ts

/**
 * Proves to the server that this is our genuine app on a real device (App Attest / Play Integrity, flow: convex/attest.ts),
 * at most once per signed-in user per 30 days. Native only; never throws, never blocks the UI.
 */
export async function attestDevice(convex: ConvexReactClient, userId: string) {
  const os = process.env.EXPO_OS;
  if (os !== 'ios' && os !== 'android') return;
  const cacheKey = `mitda.attest.${userId}`;
  if (Date.now() - Number(store.get(cacheKey) ?? 0) < REATTEST_MS) return;
  try {
    if (os === 'ios' && !AppIntegrity.isSupported) return; // simulators and old devices
    const c = await convex.mutation(api.attest.challenge, { deviceId: deviceId(), platform: os });
    if (!c) return; // not configured on the server, or already attested
    let token: string;
    let keyId: string | undefined;
    if (os === 'ios') {
      keyId = await AppIntegrity.generateKeyAsync();
      token = await AppIntegrity.attestKeyAsync(keyId, c.nonce);
    } else {
      await AppIntegrity.prepareIntegrityTokenProviderAsync(c.cloudProjectNumber!);
      token = await AppIntegrity.requestIntegrityCheckAsync(c.nonce);
    }
    if (await convex.action(api.attestNode.verify, { nonce: c.nonce, token, keyId })) store.set(cacheKey, String(Date.now()));
  } catch (e) {
    if (__DEV__) console.warn('attest: skipped', e);
  }
}
