// Checks an identity token from the native Sign in with Apple sheet (convex/auth.ts signInWithAppleNative).
// Web Crypto only, so it runs inside a mutation. Tests: node --test convex/lib/appleToken.test.ts

export type AppleClaims = { sub: string; email?: string; email_verified?: boolean | string };

const bytes = (b64url: string) => {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const json = (b64url: string) => JSON.parse(new TextDecoder().decode(bytes(b64url)));

/**
 * The token's claims when Apple signed it (RS256, one of `keys`: Apple's JWKS) for `audience` and it hasn't expired;
 * 'unknownKey' when it names a key we don't have yet (Apple rotated them), else null.
 */
export async function verifyAppleToken(token: string, keys: JsonWebKey[], audience: string, now = Date.now()): Promise<AppleClaims | 'unknownKey' | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = json(parts[0]);
    if (header.alg !== 'RS256') return null;
    const jwk = keys.find((k) => (k as { kid?: string }).kid === header.kid);
    if (!jwk) return 'unknownKey';
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!ok) return null;
    const claims = json(parts[1]);
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== 'https://appleid.apple.com' || !aud.includes(audience) || typeof claims.exp !== 'number' || claims.exp * 1000 < now) return null;
    return typeof claims.sub === 'string' && claims.sub ? claims : null;
  } catch {
    return null;
  }
}
