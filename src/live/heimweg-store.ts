import { store } from '@/utils/guest';

import { parseSaved, STORE_KEY, type Saved } from './heimweg-core';

// The running Heimweg, kept on the device (the home label never leaves it).
export const loadSaved = () => parseSaved(store.get(STORE_KEY));
export const save = (s: Saved) => store.set(STORE_KEY, JSON.stringify(s));
export const clearSaved = () => store.set(STORE_KEY, '');

/** The app's scheme: a live surface's link starts with it (`liveUrl` in heimweg-core.ts; rounds: `r/<id>`). */
export const LIVE_URL = 'mitda://';
