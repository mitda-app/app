// The launch waitlist (docs/tech/SITE.md "Before launch"): one mail when the app is in the stores, nothing else.
export const PENDING_TTL_MS = 48 * 3_600_000; // an unconfirmed address is gone after this

/** Plausible enough to mail, not RFC 5322: one @, a dot in the domain, no spaces, at most 254 characters. */
export const isEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

/** The link token for confirming and leaving: 128 random bits, URL-safe. */
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
