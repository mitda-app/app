// Random link tokens (plans, waitlist, guests) and their shape. Pure: runs under node:test.

/** 16 random bytes, base64url (22 chars). Convex seeds crypto per function run, so tokens are not predictable by clients. */
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Lowercase letters and digits without the look-alikes 0, o, 1, l and i: 31 characters, for codes people type off paper. */
export const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
/** A code of them; `random` is Math.random (seeded inside a mutation). */
export const randomCode = (length: number, random: () => number) => Array.from({ length }, () => CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)]).join('');

/** The shape every token we hand out has (ours are 22 chars; guests' client ids up to 64). */
export const isToken = (s: string) => /^[\w-]{16,64}$/.test(s);
