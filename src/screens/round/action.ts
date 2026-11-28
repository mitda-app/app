import { ConvexError } from 'convex/values';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

/** 'rate limited' → 'rateLimited': the backend's error codes as i18n keys (same as src/utils/manage-error.ts). */
const key = (code: string) => code.replace(/ (\w)/g, (_, c: string) => c.toUpperCase());

/**
 * Runs one round mutation (convex/rounds.ts) with its haptics and error handling. A missing name or age opens the
 * sheet that fixes it; every other failure becomes one line (`error`). `run` resolves to whether it worked.
 * Not `useRun`: the two redirects are no errors (no haptic), and the codes have their own texts.
 */
export function useRoundAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true);
    setError(undefined);
    try {
      await action();
      haptic.success();
      return true;
    } catch (e) {
      const code = e instanceof ConvexError && typeof e.data === 'string' ? e.data : '';
      if (code === 'no name') router.push('/profile-name' as Href);
      else if (code === 'no age') router.push('/age?from=round' as Href);
      else {
        haptic.error();
        setError(t(`social.rounds.error.${key(code) || 'generic'}`, { defaultValue: t('social.rounds.error.generic') }));
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { run, busy, error };
}
