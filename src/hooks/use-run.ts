import { useRef, useState } from 'react';

import { useToast } from '@/components/toast';
import { adminFault, errorText } from '@/utils/manage-error';
import { haptic } from '@/utils/haptics';

/**
 * The one way to run a mutation from a button (COMPONENTS.md "Feedback"). It owns the feedback, so every action feels alike:
 * - `busy` goes on the Button's `busy` prop, `error` into the `StatusLine` above it.
 * - Success: one success haptic, and a toast when `done` gives a text ("Gespeichert.").
 * - Failure: one error haptic and the backend's reason as `error`.
 * One call at a time, so a double tap doesn't send twice. Resolves to whether it worked.
 * `errorOf`: the failure's text when a screen has its own words (the public site); default the backend's reason. A crash
 * of the backend an admin reads as it is.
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
    let ok = false;
    // No `finally` and no `? :` inside: React Compiler skips a hook with either in a `try`, and `run` would be new on every render.
    try {
      const result = await call();
      haptic.success();
      let text = done;
      if (typeof text === 'function') text = text(result) as string | undefined;
      if (text) toast.show(text, opts);
      ok = true;
    } catch (e) {
      haptic.error();
      setError(adminFault(e) ?? errorOf(e));
    }
    running.current = false;
    setBusy(false);
    return ok;
  };
  /** A check the form fails before calling the server. */
  const fail = (message: string) => {
    haptic.error();
    setError(message);
  };
  return { busy, error, setError, run, fail };
}
