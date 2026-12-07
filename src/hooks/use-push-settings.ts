import { useMutation } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { api } from '@convex/_generated/api';
import { PUSH_KINDS, type PushKind } from '@convex/lib/pushKinds';
import { syncPushToken } from '@/utils/push';

const native = process.env.EXPO_OS !== 'web';

/** `off`: the phone doesn't allow notifications and won't ask again. `ask`: it would still ask. Undefined while unknown. */
type Permission = 'granted' | 'ask' | 'off';

const read = () =>
  Notifications.getPermissionsAsync()
    .then((p): Permission => (p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'off'))
    .catch((): Permission => 'ask');

/**
 * Einstellungen → Mitteilungen: the four kinds of push and the phone's permission, read again whenever the app comes
 * back to the front (the way to change it is the phone's settings). `on` is what reaches this account: a kind that is
 * switched on while the phone hasn't been asked yet reads as off, and turning any on asks. A refusal leaves it as it
 * was and sets `off`. `set` throws when saving fails. Accounts only: guests go through `useGate`.
 */
export function usePushSettings(me: { dropOptIn?: boolean; pushOff?: string[] } | null | undefined) {
  const update = useMutation(api.users.updateProfile);
  const [permission, setPermission] = useState<Permission>();
  useEffect(() => {
    if (!native) return;
    let live = true;
    const check = () => void read().then((p) => live && setPermission(p));
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  const stored = (kind: PushKind) => (kind === 'drop' ? !!me?.dropOptIn : !me?.pushOff?.includes(kind));
  const set = async (kind: PushKind, on: boolean) => {
    if (on && permission !== 'granted') {
      const granted = (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
      setPermission(granted ? 'granted' : 'off');
      if (!granted) return;
      syncPushToken();
    }
    await update(kind === 'drop' ? { dropOptIn: on } : { push: { kind, on } });
  };
  return {
    kinds: PUSH_KINDS,
    /** The phone's settings must change first: the switches can't be moved. */
    off: permission === 'off',
    /** The account or the permission still loads: a switch that can't be moved yet, never "off". */
    loading: me === undefined || permission === undefined,
    on: (kind: PushKind) => stored(kind) && permission !== 'ask',
    set,
  };
}
