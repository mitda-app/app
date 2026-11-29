/** How far a clock sent to a public query is rounded down. */
const CLOCK_STEP = 2 * 60_000;

/**
 * The time to send as a query's `now`: rounded down to 2 minutes, so everyone opening a screen in the same 2 minutes
 * sends the same args and Convex answers them from one cached run. With the exact clock every person was a fresh run:
 * 1,000 guests on the feed took seconds per answer and got dropped (docs/tech/SIMULATED_USERS.md). Use it for the
 * `now` arg only; a countdown on screen keeps the exact clock.
 */
export const queryClock = (at = Date.now(), step = CLOCK_STEP) => Math.floor(at / step) * step;
