import { i18n } from '@/i18n';
import { store } from '@/utils/guest';

import { parseSaved, STORE_KEY, type Saved } from './heimweg-core';

// The running Heimweg, kept on the device (the home label never leaves it).
export const loadSaved = () => parseSaved(store.get(STORE_KEY));
export const save = (s: Saved) => store.set(STORE_KEY, JSON.stringify(s));
export const clearSaved = () => store.set(STORE_KEY, '');

/** Tapping the surface opens the app. */
export const LIVE_URL = 'mitda://';

const hmFmt = () => new Intl.DateTimeFormat(i18n.locale, { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
export const hm = (ms: number) => hmFmt().format(ms);
