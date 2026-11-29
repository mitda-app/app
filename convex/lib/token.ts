// Random link tokens (plans, waitlist, guests) and their shape. Pure: runs under node:test.

/** 16 random bytes, base64url (22 chars). Convex seeds crypto per function run, so tokens are not predictable by clients. */
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The shape every token we hand out has (ours are 22 chars; guests' client ids up to 64). */
export const isToken = (s: string) => /^[\w-]{16,64}$/.test(s);
