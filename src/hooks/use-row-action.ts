import { useRef } from 'react';

import { useToast } from '@/components/toast';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

/**
 * Runs the action of a row in a list that has no form (COMPONENTS.md "Feedback"): success haptic + toast (`done`), or
 * error haptic + the backend's reason as a toast. A form uses `useRun` (./use-run.ts) and shows its error inline.
 * One call at a time per hook, so a double tap doesn't send twice. Resolves to whether it worked.
 */
export function useRowAction() {
  const toast = useToast();
  const busy = useRef(false);
  return async <T,>(run: () => Promise<T>, done?: string | ((result: T) => string | undefined)) => {
    if (busy.current) return false;
    busy.current = true;
    let ok = false;
    // No `finally` and no `? :` inside: React Compiler skips a hook with either in a `try` (as in ./use-run.ts).
    try {
      const result = await run();
      haptic.success();
      let text = done;
      if (typeof text === 'function') text = text(result);
      if (text) toast.show(text);
      ok = true;
    } catch (e) {
      haptic.error();
      toast.show(errorText(e));
    }
    busy.current = false;
    return ok;
  };
}
