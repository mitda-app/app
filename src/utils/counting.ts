// "Nutzung mitzählen" in Einstellungen (docs/tech/NUMBERS.md "The off switch"): this device's objection to being
// counted (Art. 21 GDPR). Kept on the device, so it works without an account. Off: no beat, no use count and no open
// count leaves the device (`pulse`, `track`, `useSeen` ask here), and the server deletes the install's row.
import { deviceId } from '@/utils/device';
import { store } from '@/utils/guest';
import { CONVEX_HTTP as SITE } from '@/utils/origins';

const KEY = 'mitda.counting';
// 'leaving': switched off, but the server has not yet said that the install's row is gone.
type Saved = 'on' | 'leaving' | 'off';

const saved = (): Saved => {
  try {
    const value = store.get(KEY);
    return value === 'leaving' || value === 'off' ? value : 'on';
  } catch {
    return 'on'; // no storage: nothing could remember an objection either
  }
};

export const countingOn = () => saved() === 'on';

export function saveCounting(on: boolean) {
  store.set(KEY, on ? 'on' : 'leaving');
  if (!on) forgetInstall();
}

/**
 * Asks the server to delete this install's row, until it has answered once: `pulse` calls it in place of each beat, so
 * an objection made offline still arrives. Fire and forget: never throws.
 */
export function forgetInstall(): void {
  try {
    if (saved() !== 'leaving') return;
    fetch(`${SITE}/pulse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: deviceId(), platform: process.env.EXPO_OS ?? 'unknown', off: true }),
      keepalive: true,
    })
      .then((res) => {
        // Switched on again meanwhile: the next beat makes a new row.
        if (res.ok && saved() === 'leaving') store.set(KEY, 'off');
      })
      .catch(() => {});
  } catch {
    // No fetch, no storage, no base URL: the next beat tries again.
  }
}
