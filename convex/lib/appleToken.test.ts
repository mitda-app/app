/// <reference types="node" />
// Run: node --test convex/lib/appleToken.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { verifyAppleToken } from './appleToken.ts';

const alg = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
const b64url = (b: Uint8Array | string) => Buffer.from(b).toString('base64url');

async function setup() {
  const pair = (await crypto.subtle.generateKey(alg, true, ['sign', 'verify'])) as CryptoKeyPair;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
  const sign = async (claims: object, kid = 'k1') => {
    const body = `${b64url(JSON.stringify({ alg: 'RS256', kid }))}.${b64url(JSON.stringify(claims))}`;
    const sig = new Uint8Array(await crypto.subtle.sign(alg.name, pair.privateKey, new TextEncoder().encode(body)));
    return `${body}.${b64url(sig)}`;
  };
  return { jwk, sign };
}

const now = Date.parse('2026-11-29');
const good = { iss: 'https://appleid.apple.com', aud: 'de.mitda.app', sub: '001.abc', exp: now / 1000 + 600, email: 'a@b.de', email_verified: 'true' };

test('a token Apple signed for the app passes', async () => {
  const { jwk, sign } = await setup();
  const claims = await verifyAppleToken(await sign(good), [jwk], 'de.mitda.app', now);
  assert.equal(claims && claims !== 'unknownKey' ? claims.sub : null, '001.abc');
});

test('rejects a wrong app, issuer, expiry, key or signature', async () => {
  const { jwk, sign } = await setup();
  const other = await setup();
  const check = (t: string) => verifyAppleToken(t, [jwk], 'de.mitda.app', now);
  assert.equal(await check(await sign({ ...good, aud: 'host.exp.Exponent' })), null);
  assert.equal(await check(await sign({ ...good, iss: 'https://evil.example' })), null);
  assert.equal(await check(await sign({ ...good, exp: now / 1000 - 1 })), null);
  assert.equal(await check(await sign(good, 'k2')), 'unknownKey');
  assert.equal(await check(await other.sign(good)), null);
  assert.equal(await check('garbage'), null);
});
