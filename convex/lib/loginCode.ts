// The 6-digit sign-in code that rides along with the emailed link (docs/tech/AUTH.md "Email code").
export const CODE_TTL_MS = 10 * 60 * 1000; // as the link
export const MAX_TRIES = 5;

export const normalEmail = (email: string) => email.trim().toLowerCase();
export const cleanCode = (input: string) => input.replace(/\D/g, '');

/** Convex seeds crypto per function run, so codes are not predictable by clients. */
export function newCode() {
  return String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
}

export type CodeCheck = 'ok' | 'wrong' | 'tooMany' | 'expired';

/** `tries` counts earlier wrong guesses; the guess that uses up the last try already answers 'tooMany'. */
export function checkCode(row: { code: string; tries: number; expiresAt: number } | null, input: string, now: number): CodeCheck {
  if (!row || row.expiresAt <= now) return 'expired';
  if (row.code === cleanCode(input)) return 'ok';
  return row.tries + 1 >= MAX_TRIES ? 'tooMany' : 'wrong';
}
