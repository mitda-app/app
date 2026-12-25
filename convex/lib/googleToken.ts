// Checks the ID token from Android's Google account sheet (convex/auth.ts signInWithGoogleNative).
// Tests: node --test convex/lib/googleToken.test.ts
import { verifyToken } from './appleToken.ts';

export type GoogleClaims = { sub: string; nonce: string; email?: string; email_verified?: boolean; name?: string; hd?: string };

// Google signs with either spelling.
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

/**
 * The token's claims when Google signed it (one of `keys`: Google's JWKS) for `audience`, our own web client id, it
 * hasn't expired and it carries a nonce (which the caller must have issued: auth.ts); 'unknownKey' when it names a
 * key we don't have yet, else null. The address in it counts only with `email_verified: true` (lib/signIns.ts).
 */
export async function verifyGoogleToken(token: string, keys: JsonWebKey[], audience: string, now = Date.now()): Promise<GoogleClaims | 'unknownKey' | null> {
  const claims = await verifyToken<GoogleClaims>(token, keys, ISSUERS, audience, now);
  if (!claims || claims === 'unknownKey') return claims;
  return typeof claims.nonce === 'string' && claims.nonce ? claims : null;
}

/** What the account is filed under, as the library's `normalizeGoogleProfile` does for the browser flow: the same account either way in. */
export const googleProfile = (claims: GoogleClaims) => ({
  id: claims.sub,
  email: typeof claims.email === 'string' ? claims.email : undefined,
  emailVerified: claims.email_verified === true,
  name: typeof claims.name === 'string' ? claims.name : undefined,
  hostedDomain: typeof claims.hd === 'string' ? claims.hd : undefined,
});
