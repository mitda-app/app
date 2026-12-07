// Heimweg live surface: iOS Live Activity (heimweg.ios.ts), Android ongoing notification / Live Update
// (heimweg.android.ts). This file is the web build and the types: nothing runs on the web.
// Docs: docs/tech/TRANSIT.md "Live surface (native)". Import it from the root layout so the Android push task exists early.
import type { HeimwegAttributes, HeimwegState } from './heimweg-core';

export type { HeimwegAttributes, HeimwegState } from './heimweg-core';

export function heimwegSupported(): boolean {
  return false;
}

/** `target`: the page of the reminder it is for ('/e/<id>'); a tap on the surface lands there. */
export async function startHeimweg(_attrs: HeimwegAttributes, _state: HeimwegState, _target?: string): Promise<{ id: string; pushToken?: string; platform: 'ios' | 'android' }> {
  throw new Error('Heimweg is not available on the web');
}

export async function endHeimweg(): Promise<void> {}

export function activeHeimweg(): { id: string; state: HeimwegState } | null {
  return null;
}

/** iOS: the activity's APNs update token; it can arrive or rotate after the start. */
export function onHeimwegPushToken(_cb: (token: string) => void): () => void {
  return () => {};
}
