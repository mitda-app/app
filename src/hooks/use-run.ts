import { useRef, useState } from 'react';

import { useToast } from '@/components/toast';
import { errorText } from '@/utils/manage-error';
import { haptic } from '@/utils/haptics';

/**
 * The one way to run a mutation from a button (COMPONENTS.md "Feedback"). It owns the feedback, so every action feels alike:
 * - `busy` goes on the Button's `busy` prop, `error` into the `StatusLine` above it.
 * - Success: one success haptic, and a toast when `done` gives a text ("Gespeichert.").
 * - Failure: one error haptic and the backend's reason as `error`.
 * One call at a time, so a double tap doesn't send twice. Resolves to whether it worked.
 * `errorOf`: the failure's text when a screen has its own words (the public site); default the backend's reason.
 */
export function useRun(errorOf: (e: unknown) => string = errorText) {
  const toast = useToast();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async <T,>(call: () => Promise<T>, done?: string | ((result: T) => string | void), /** `hand`: the brand hand waves in the toast (a friendly moment: something went live). */ opts?: { hand?: boolean }) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const result = await call();
      haptic.success();
      const text = typeof done === 'function' ? done(result) : done;
      if (text) toast.show(text, opts);
      return true;
    } catch (e) {
      haptic.error();
      setError(errorOf(e));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  /** A check the form fails before calling the server. */
  const fail = (message: string) => {
    haptic.error();
    setError(message);
  };
  return { busy, error, setError, run, fail };
}
