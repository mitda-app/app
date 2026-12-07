import { useMutation } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { syncPushToken } from '@/utils/push';

const native = process.env.EXPO_OS !== 'web';

/**
 * The Wochenend-Drop push (`users.dropOptIn`) from the Drop page's "Sag mir Bescheid" (Einstellungen: `usePushSettings`).
 * Turning it on needs the phone's permission; a refusal leaves it off and sets `denied` (say where to change that).
 * `setDrop` resolves to whether it is on now and throws when saving fails. Accounts only: guests go through `useGate`.
 */
export function useDropOptIn() {
  const update = useMutation(api.users.updateProfile);
  const [denied, setDenied] = useState(false);
  const setDrop = async (on: boolean) => {
    const granted = !on || !native || (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
    setDenied(!granted);
    if (on && granted) syncPushToken();
    await update({ dropOptIn: on && granted });
    return on && granted;
  };
  return { setDrop, denied };
}
