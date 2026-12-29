// The larger text of Mein Place, kept on this device.
import { useSyncExternalStore } from 'react';

import { deviceValue } from '@/utils/device-value';
import { store } from '@/utils/guest';

const LARGE = 'mitda.manage.large';
const large = deviceValue(store.get(LARGE) === '1', (on) => store.set(LARGE, on ? '1' : ''));
/** How much larger every text of Mein Place is while "Größere Schrift" is on. */
export const LARGER = 1.18;
export const setLarge = large.set;
// The server knows no device: its HTML has the normal size.
export const useLarge = () => useSyncExternalStore(large.subscribe, large.get, () => false);
