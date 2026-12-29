import { useEffect, useState } from 'react';

/** The clock, ticking every `stepMs` while `enabled`: for countdowns and "läuft gerade" labels. One timer per caller. */
export function useNow(stepMs = 60_000, enabled = true) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(Date.now());
    // Catch up at once after a pause, without a render inside the effect; right after mounting there is nothing to catch up.
    const first = setTimeout(() => setNow((n) => (Date.now() - n < 1000 ? n : Date.now())), 0);
    const id = setInterval(tick, stepMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [stepMs, enabled]);
  return now;
}
