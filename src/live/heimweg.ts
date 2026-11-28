// Heimweg live surface: iOS Live Activity (heimweg.ios.ts), Android ongoing notification / Live Update
// (heimweg.android.ts). This file is the web build and the types: nothing runs on the web.
// Docs: docs/tech/TRANSIT.md "Live surface (native)". Import it from the root layout so the Android push task exists early.
import type { HeimwegAttributes, HeimwegState } from './heimweg-core';

export type { HeimwegAttributes, HeimwegState } from './heimweg-core';

export function heimwegSupported(): boolean {
  return false;
}

export async function startHeimweg(_attrs: HeimwegAttributes, _state: HeimwegState): Promise<{ id: string; pushToken?: string; platform: 'ios' | 'android' }> {
  throw new Error('Heimweg is not available on the web');
}

export async function updateHeimweg(_state: HeimwegState): Promise<void> {}

export async function endHeimweg(): Promise<void> {}

export function activeHeimweg(): { id: string; state: HeimwegState } | null {
  return null;
}

/** iOS: the activity's APNs update token; it can arrive or rotate after the start. */
export function onHeimwegPushToken(_cb: (token: string) => void): () => void {
  return () => {};
}

/** iOS 17.2+: the app-wide push-to-start token (additive to the contract). No-op elsewhere. */
export function onHeimwegPushToStartToken(_cb: (token: string) => void): () => void {
  return () => {};
}

/** Android 16+: shown as a Live Update (additive to the contract). False elsewhere. */
export function heimwegPromoted(): boolean {
  return false;
}
