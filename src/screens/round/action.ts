import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';

import { useToast } from '@/components/toast';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorCode, errorKey } from '@/utils/manage-error';

/**
 * Runs one round mutation (convex/rounds.ts) with its haptics and error handling. A missing name or age opens the
 * sheet that fixes it; every other failure becomes one line (`error`). `run` resolves to whether it worked.
 * `done`: the toast on success. `quiet`: no success haptic, for a pick from a `Chip`, which brings its own.
 * Not `useRun`: the two redirects are no errors (no haptic), and the codes have their own texts.
 * `texts`: where they are, `age`: which opener the age sheet speaks for (a giveaway brings its own).
 */
export function useRoundAction(texts = 'social.rounds.error', age = '/age?from=round') {
  const router = useRouter();
  const toast = useToast();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const run = async (action: () => Promise<unknown>, opts?: { done?: string; quiet?: boolean }) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError(undefined);
    // The try only awaits: the compiler skips a hook with a `finally`, or with a `?.`, `?:` or `||` inside a try.
    let failed: unknown;
    try {
      await action();
    } catch (e) {
      failed = e ?? new Error();
    }
    const ok = failed === undefined;
    if (ok) {
      if (!opts?.quiet) haptic.success();
      if (opts?.done) toast.show(opts.done);
    } else {
      const code = errorCode(failed);
      if (code === 'no name') router.push('/profile-name' as Href);
      else if (code === 'no age') router.push(age as Href);
      else {
        haptic.error();
        setError(t(`${texts}.${errorKey(code) || 'generic'}`, { defaultValue: t('common.error') }));
      }
    }
    running.current = false;
    setBusy(false);
    return ok;
  };

  return { run, busy, error };
}
