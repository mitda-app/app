import { useEffect, useSyncExternalStore } from 'react';

import { useMe } from '@/hooks/use-me';
import { deviceValue } from '@/utils/device-value';
import { store } from '@/utils/guest';
import { forget, NO_RECENT, ownedBy, parseRecent, remember } from '@/utils/recent-searches';

const KEY = 'mitda.searches';
const device = deviceValue(parseRecent(store.json<unknown>(KEY, null)), (recent) => store.set(KEY, JSON.stringify(recent)));
const setList = (list: readonly string[]) => device.set({ ...device.get(), list });

/** A search one of whose results was opened. */
export const rememberSearch = (text: string) => setList(remember(device.get().list, text));
export const forgetSearch = (text: string) => setList(forget(device.get().list, text));
/** "Leeren", and its undo with the list as it was. */
export const setRecentSearches = setList;

/**
 * "Zuletzt gesucht", newest first: on this device only, so it is there offline too. Web: never in the server's HTML.
 * Signing out empties it; it is checked here, where it is read, so no sign-out path can forget to.
 */
export function useRecentSearches() {
  const me = useMe();
  const recent = useSyncExternalStore(device.subscribe, device.get, () => NO_RECENT);
  // undefined while the session loads (or offline): the list stays as it is.
  const id = me === undefined ? undefined : (me?._id ?? null);
  useEffect(() => {
    if (id === undefined) return;
    const next = ownedBy(device.get(), id);
    if (next !== device.get()) device.set(next);
  }, [id]);
  // Already in this render: not one frame of a list that is someone else's.
  return (id === undefined ? recent : ownedBy(recent, id)).list;
}
