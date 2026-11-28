import * as Application from 'expo-application';

import { store } from './guest';

/**
 * This install's device id, for device bans and per-device deal limits (docs/tech/SECURITY.md). The server only stores a
 * salted hash. Android: ANDROID_ID (kept across reinstalls). iOS: a keychain id (the keychain outlives uninstalling).
 * Web: localStorage, which anyone can clear; App Attest / Play Integrity cover native only.
 */
export function deviceId() {
  if (process.env.EXPO_OS === 'android') {
    const id = Application.getAndroidId();
    if (id) return 'a:' + id;
  }
  let id = store.get('mitda.device');
  if (!id) {
    id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    store.set('mitda.device', id);
  }
  return id;
}
