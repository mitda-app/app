import { useConvex, useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { useMe } from '@/hooks/use-me';
import { attestDevice } from '@/utils/attest';
import { deviceId } from '@/utils/device';

/**
 * On every sign-in and app start, tells the server which device this account is on (device bans), then proves the app
 * is genuine (App Attest / Play Integrity) when it hasn't lately. docs/tech/SECURITY.md. Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`).
 * @not Anywhere but the root layout.
 */
export function DeviceSync() {
  const me = useMe();
  const userId = me?._id;
  const convex = useConvex();
  const register = useMutation(api.devices.register);
  useEffect(() => {
    if (!userId) return;
    // best effort; again on the next start
    register({ deviceId: deviceId(), platform: process.env.EXPO_OS ?? 'unknown' })
      .then(() => attestDevice(convex, userId))
      .catch(() => {});
  }, [userId, register, convex]);
  return null;
}
