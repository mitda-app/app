import { MIN } from '../../../convex/lib/time.ts';

/**
 * Runs `go` after `wait` ms, but never under a moving finger: when the list has moved since (`at`: how far it is
 * scrolled), only once it has lain still for a minute. Returns the stop.
 */
export function onceStill(wait: number, at: () => number, go: () => void) {
  let seen = at();
  const look = () => {
    const y = at();
    if (y === seen) return go();
    seen = y;
    id = setTimeout(look, MIN);
  };
  let id = setTimeout(look, wait);
  return () => clearTimeout(id);
}
