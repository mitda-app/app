'use node';

import { v } from 'convex/values';
import { createSign } from 'node:crypto';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { action } from './_generated/server';
import { checkPlayVerdict, sha256, verifyAppleAttestation } from './lib/attest';
import { env } from './lib/env';

// Verifies a device attestation against a challenge from attest.challenge (flow: convex/attest.ts). Node runtime for
// X.509 chain checks (App Attest) and RS256 signing (Google's service-account OAuth).

const google = new Map<string, { token: string; until: number }>(); // by scope

const b64url = (s: string) => Buffer.from(s).toString('base64url');

/** OAuth access token for a Google API from a service-account key JSON (JWT bearer grant, no googleapis SDK). Also FCM's (pushNative.ts). */
export async function googleToken(serviceAccount: string, scope: string) {
  const cached = google.get(scope);
  if (cached && cached.until > Date.now()) return cached.token;
  const sa = JSON.parse(serviceAccount) as { client_email: string; private_key: string };
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 };
  const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify(claims))}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  if (!res.ok) throw new Error(`google oauth ${res.status}`);
  const { access_token, expires_in } = (await res.json()) as { access_token: string; expires_in: number };
  google.set(scope, { token: access_token, until: Date.now() + (expires_in - 300) * 1000 });
  return access_token;
}

/** Google decrypts and verifies the integrity token; we then check the verdict ourselves. */
async function decodePlay(token: string) {
  const res = await fetch(`https://playintegrity.googleapis.com/v1/${env.ANDROID_PACKAGE}:decodeIntegrityToken`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await googleToken(env.PLAY_INTEGRITY_SERVICE_ACCOUNT, 'https://www.googleapis.com/auth/playintegrity')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ integrity_token: token }),
  });
  // 400 = a token Google can't decode (forged or for another app): a real failure, not an outage.
  if (res.status === 400) return null;
  if (!res.ok) throw new Error(`play integrity ${res.status}`);
  return ((await res.json()) as { tokenPayloadExternal: Parameters<typeof checkPlayVerdict>[0] }).tokenPayloadExternal;
}

/** True once this device is attested. `keyId` is the App Attest key (iOS only). */
export const verify = action({
  args: { nonce: v.string(), token: v.string(), keyId: v.optional(v.string()) },
  handler: async (ctx, { nonce, token, keyId }) => {
    // getAuthUserId's types don't accept an action ctx on this convex version; same parse: subject = "userId|sessionId".
    const userId = (await ctx.auth.getUserIdentity())?.subject.split('|')[0] as Id<'users'> | undefined;
    if (!userId || token.length > 20_000) return false;
    const c = await ctx.runMutation(internal.attest.consume, { nonce, userId });
    if (!c) return false;
    let reason: string | null;
    if (c.platform === 'ios') {
      try {
        reason = keyId
          ? verifyAppleAttestation({ attestation: token, keyId, clientDataHash: sha256(nonce), appId: env.ATTEST_IOS_APP_ID, now: Date.now() })
          : 'no key id';
      } catch {
        reason = 'malformed';
      }
    } else {
      try {
        const verdict = await decodePlay(token);
        reason = verdict ? checkPlayVerdict(verdict, nonce, env.ANDROID_PACKAGE) : 'undecodable token';
      } catch (e) {
        // Google outage or bad config: not the device's fault, so no security event; it retries on the next app start.
        console.warn('attest: Play Integrity unavailable', String(e));
        return false;
      }
    }
    await ctx.runMutation(internal.attest.record, { userId, key: c.key, platform: c.platform, reason: reason ?? undefined });
    return !reason;
  },
});
