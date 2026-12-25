/// <reference types="node" />
// Run: node --test convex/lib/googleToken.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { googleProfile, verifyGoogleToken, type GoogleClaims } from './googleToken.ts';
import { verifiedEmail } from './signIns.ts';

const alg = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
const b64url = (b: Uint8Array | string) => Buffer.from(b).toString('base64url');

async function setup() {
  const pair = (await crypto.subtle.generateKey(alg, true, ['sign', 'verify'])) as CryptoKeyPair;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
  const sign = async (claims: object, header: object = { alg: 'RS256', kid: 'k1' }) => {
    const body = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
    const sig = new Uint8Array(await crypto.subtle.sign(alg.name, pair.privateKey, new TextEncoder().encode(body)));
    return `${body}.${b64url(sig)}`;
  };
  return { jwk, sign };
}

const now = Date.parse('2026-12-07');
const WEB = '1234-abc.apps.googleusercontent.com';
const good = { iss: 'https://accounts.google.com', aud: WEB, azp: '1234-android.apps.googleusercontent.com', sub: '1122334455', exp: now / 1000 + 600, nonce: 'n1', email: 'lena@gmail.com', email_verified: true, name: 'Lena' };

test('a token Google signed for our client passes, under either issuer spelling', async () => {
  const { jwk, sign } = await setup();
  for (const iss of ['https://accounts.google.com', 'accounts.google.com']) {
    const claims = await verifyGoogleToken(await sign({ ...good, iss }), [jwk], WEB, now);
    assert.equal(claims && claims !== 'unknownKey' ? claims.sub : null, '1122334455');
    assert.equal(claims && claims !== 'unknownKey' ? claims.nonce : null, 'n1');
  }
});

test('rejects another client, issuer, expiry, key, signature, algorithm, a missing nonce and no client id', async () => {
  const { jwk, sign } = await setup();
  const other = await setup();
  const check = (t: string, audience = WEB) => verifyGoogleToken(t, [jwk], audience, now);
  // Another app's token for the same person: its audience is that app's client.
  assert.equal(await check(await sign({ ...good, aud: 'other.apps.googleusercontent.com' })), null);
  // Our Android client is only the party it was issued to (`azp`), never the audience.
  assert.equal(await check(await sign({ ...good, aud: good.azp })), null);
  assert.equal(await check(await sign({ ...good, iss: 'https://appleid.apple.com' })), null);
  assert.equal(await check(await sign({ ...good, exp: now / 1000 - 1 })), null);
  assert.equal(await check(await sign({ ...good, exp: undefined })), null);
  assert.equal(await check(await sign(good, { alg: 'RS256', kid: 'k2' })), 'unknownKey');
  assert.equal(await check(await other.sign(good)), null);
  assert.equal(await check(await sign(good, { alg: 'none', kid: 'k1' })), null);
  assert.equal(await check(await sign({ ...good, nonce: undefined })), null);
  assert.equal(await check(await sign({ ...good, nonce: '' })), null);
  assert.equal(await check(await sign({ ...good, sub: undefined })), null);
  // The backend without a client id accepts nothing, a token without audience included.
  assert.equal(await check(await sign({ ...good, aud: '' }), ''), null);
  assert.equal(await check('garbage'), null);
});

test('the address counts only when Google calls it verified', () => {
  assert.equal(verifiedEmail(googleProfile(good)), 'lena@gmail.com');
  assert.equal(verifiedEmail(googleProfile({ ...good, email_verified: false })), undefined);
  // Only the boolean: a string would be a claim Google does not send.
  assert.equal(verifiedEmail(googleProfile({ ...good, email_verified: 'true' } as unknown as GoogleClaims)), undefined);
  assert.equal(verifiedEmail(googleProfile({ ...good, email_verified: undefined })), undefined);
  assert.deepEqual(googleProfile({ sub: '9', nonce: 'n' }), { id: '9', email: undefined, emailVerified: false, name: undefined, hostedDomain: undefined });
});
