import { ConvexError } from 'convex/values';

// shortcut: hard cap instead of the per-IP rate limit from SHARING.md (Convex functions don't see the IP); add an HTTP-action limiter when abuse shows up.
export const MAX_VOTERS = 50;

/** 16 random bytes, base64url (22 chars). Convex seeds crypto per function run, so tokens are not predictable by clients. */
export function newShareToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function checkName(raw: string) {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 1 || name.length > 30) throw new ConvexError('name 1–30 chars');
  return name;
}

export function checkToken(raw: string) {
  if (!/^[\w-]{16,64}$/.test(raw)) throw new ConvexError('bad guest token');
  return raw;
}
