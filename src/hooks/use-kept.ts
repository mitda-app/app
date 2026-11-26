import { useState } from 'react';

/**
 * The last answer of a query while its arguments change in a way that doesn't matter (the clock moving on), so the
 * screen doesn't blink back to "loading". A new `key` (other filters, signed out) forgets it.
 */
export function useKept<T>(value: T | undefined, key: unknown = true) {
  const [kept, setKept] = useState({ key, value });
  if (kept.key !== key || (value !== undefined && value !== kept.value)) setKept({ key, value });
  return value ?? (kept.key === key ? kept.value : undefined);
}
