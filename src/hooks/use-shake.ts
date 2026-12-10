import { useIsFocused } from 'expo-router';
import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef } from 'react';

import { calm, shakeStep } from '@/utils/shake';

// About 16 readings a second: enough to see a shake's jolts, far below Android's limit for sensors without a permission.
const INTERVAL_MS = 60;

/**
 * Calls `onShake` when the phone is shaken (src/utils/shake.ts), while this screen is in front and `on`. Listens only
 * then, so nothing reads the sensor in the background or under a sheet. Native only: a browser asks for permission first.
 */
export function useShake(onShake: () => void, on = true) {
  const focused = useIsFocused();
  const latest = useRef(onShake);
  useEffect(() => {
    latest.current = onShake;
  });
  useEffect(() => {
    if (process.env.EXPO_OS === 'web' || !focused || !on) return;
    let state = calm;
    Accelerometer.setUpdateInterval(INTERVAL_MS);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const r = shakeStep(state, x, y, z, Date.now());
      state = r.state;
      if (r.shake) latest.current();
    });
    return () => sub.remove();
  }, [focused, on]);
}
