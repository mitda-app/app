import { useEffect, useState } from 'react';

/** The clock, ticking every `stepMs` while `enabled`: for countdowns and "läuft gerade" labels. One timer per caller. */
export function useNow(stepMs = 60_000, enabled = true) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0); // catch up at once after a pause, without a render inside the effect
    const id = setInterval(tick, stepMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [stepMs, enabled]);
  return now;
}
