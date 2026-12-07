// Activating must not hang (docs/tech/MANAGE.md "Redemption"): in a cellar bar a fresh position can take minutes while
// the 15-minute claim runs out. Pure, so it runs under `node --test`.
import { FIX_MAX_AGE_MS } from '../../../convex/lib/redeem.ts';

/** How long activating waits for a fresh position before it takes one the phone already has. */
export const FIX_WAIT_MS = 8000;
/** How long it waits for the server's answer before it says there is no connection. */
export const SEND_WAIT_MS = 10_000;
// The server refuses a fix older than FIX_MAX_AGE_MS as replayed; the margin covers the trip there and a clock a little off.
const USABLE_MS = FIX_MAX_AGE_MS - 30_000;

/** The newest of the positions the phone already has that the server would still take, or undefined. */
export function usableFix<T extends { timestamp: number }>(fixes: readonly (T | null | undefined)[], now: number): T | undefined {
  return fixes.filter((f): f is T => !!f && now - f.timestamp <= USABLE_MS).sort((a, b) => b.timestamp - a.timestamp)[0];
}

/** `promise`, or a rejection with 'timeout' after `ms`. */
export function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('timeout')), ms)));
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}
