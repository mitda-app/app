// Pull-to-refresh easter egg: this many pulls inside the window and the feed says the data is already live.
export const EAGER_PULLS = 4;
export const EAGER_WINDOW_MS = 12_000;

/** Adds a pull at `now`, keeps only the ones inside the window, and says whether that is too many. */
export function pull(times: number[], now: number) {
  const recent = [...times.filter((t) => now - t < EAGER_WINDOW_MS), now];
  return { times: recent, eager: recent.length >= EAGER_PULLS };
}
