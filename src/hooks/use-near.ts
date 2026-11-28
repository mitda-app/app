import * as Location from 'expo-location';
import { useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { i18n, t } from '@/i18n';
import { store } from '@/utils/guest';
import { metersTo, near, onSite, type LatLng, type Site } from '@/utils/near';

import { useHomeStop } from './use-home';

// Where the viewer is, for distances (docs/tech/ARCHITECTURE.md "Location"). The position lives in memory on this device
// only: it is never stored and never sent anywhere. What is remembered is the answer to "In der Nähe": '1' = on,
// '0' = said no (the feed stops offering it; the map's button still asks).
const KEY = 'mitda.near';
type State = { pos?: LatLng; choice: string | null; denied: boolean };
const initial: State = { choice: null, denied: false };
let state: State = { choice: store.get(KEY) || null, denied: false };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Low accuracy is enough for "12 Min. zu Fuß": a recent fix the OS already has, else one coarse reading. */
async function read() {
  try {
    const fix = (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    const pos = { lat: fix.coords.latitude, lng: fix.coords.longitude };
    set({ pos, denied: false });
    return pos;
  } catch {
    return state.pos;
  }
}

/** At launch and whenever the app comes back: read again, but only if "In der Nähe" is on. Never asks. */
async function refresh() {
  if (state.choice !== '1') return;
  const granted = await Location.getForegroundPermissionsAsync().then(
    (p) => p.granted,
    () => false,
  );
  if (granted) return read();
  // Taken back in the system settings: forget the position and offer "In der Nähe" again.
  store.set(KEY, '');
  set({ pos: undefined, choice: null });
}
refresh();
AppState.addEventListener('change', (s) => s === 'active' && refresh());

/** The person tapped "In der Nähe" or the map's button: the only place the location question is asked. */
async function enable() {
  const granted = await Location.requestForegroundPermissionsAsync().then(
    (p) => p.granted,
    () => false,
  );
  store.set(KEY, granted ? '1' : '0');
  set({ choice: granted ? '1' : '0', denied: !granted });
  return granted ? read() : undefined;
}

/**
 * `from`: where distances are measured from. The position if "In der Nähe" is on, else the home stop (`home: true`,
 * src/hooks/use-home.ts), else nothing. `denied`: the question was just answered with no (this session), so say why once.
 */
export function useNear() {
  const { pos, choice, denied } = useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
  const { home } = useHomeStop();
  const from = useMemo(() => (pos ? { ...pos, home: false } : home ? { lat: home.lat, lng: home.lng, home: true } : undefined), [pos, home]);
  return { from, pos, choice, denied, enable };
}

/**
 * "12 Min. zu Fuß" / "4,5 km", or "… von zu Hause" when measured from the home stop. Nothing without a position on either side.
 * A big site (`radiusM`, `entrances`) is measured to its nearest entrance or its edge, and says "Du bist da" on it.
 */
export function useNearText(to: (Omit<Site, 'lat' | 'lng'> & { lat?: number; lng?: number }) | null | undefined) {
  const { from } = useNear();
  if (!from || typeof to?.lat !== 'number' || typeof to.lng !== 'number') return undefined;
  const site = { ...to, lat: to.lat, lng: to.lng };
  if (!from.home && onSite(from, site)) return t('near.here');
  const n = near(metersTo(from, site), i18n.locale);
  return 'walkMin' in n ? t(from.home ? 'near.walkHome' : 'near.walk', { min: n.walkMin }) : t(from.home ? 'near.kmHome' : 'near.km', { km: n.km });
}
