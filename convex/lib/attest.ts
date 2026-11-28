'use node';
// Device attestation checks (convex/attest.ts, docs/tech/SECURITY.md). Each returns null when it passes, else a short
// reason for the 'attest.failed' security event. Tests: node --test convex/lib/attest.test.ts
import { createHash, X509Certificate } from 'node:crypto';

// https://www.apple.com/certificateauthority/Apple_App_Attestation_Root_CA.pem (valid until 2045)
const APPLE_ROOT = `-----BEGIN CERTIFICATE-----
MIICITCCAaegAwIBAgIQC/O+DvHN0uD7jG5yH2IXmDAKBggqhkjOPQQDAzBSMSYw
JAYDVQQDDB1BcHBsZSBBcHAgQXR0ZXN0YXRpb24gUm9vdCBDQTETMBEGA1UECgwK
QXBwbGUgSW5jLjETMBEGA1UECAwKQ2FsaWZvcm5pYTAeFw0yMDAzMTgxODMyNTNa
Fw00NTAzMTUwMDAwMDBaMFIxJjAkBgNVBAMMHUFwcGxlIEFwcCBBdHRlc3RhdGlv
biBSb290IENBMRMwEQYDVQQKDApBcHBsZSBJbmMuMRMwEQYDVQQIDApDYWxpZm9y
bmlhMHYwEAYHKoZIzj0CAQYFK4EEACIDYgAERTHhmLW07ATaFQIEVwTtT4dyctdh
NbJhFs/Ii2FdCgAHGbpphY3+d8qjuDngIN3WVhQUBHAoMeQ/cLiP1sOUtgjqK9au
Yen1mMEvRq9Sk3Jm5X8U62H+xTD3FE9TgS41o0IwQDAPBgNVHRMBAf8EBTADAQH/
MB0GA1UdDgQWBBSskRBTM72+aEH/pwyp5frq5eWKoTAOBgNVHQ8BAf8EBAMCAQYw
CgYIKoZIzj0EAwMDaAAwZQIwQgFGnByvsiVbpTKwSga0kP0e8EeDS4+sQmTvb7vn
53O5+FRXgeLhpJ06ysC5PrOyAjEAp5U4xDgEgllF7En3VcE3iexZZtKeYnpqtijV
oyFraWVIyd/dganmrduC1bmTBGwD
-----END CERTIFICATE-----`;

export const sha256 = (...parts: (Buffer | string)[]) => {
  const h = createHash('sha256');
  for (const p of parts) h.update(p);
  return h.digest();
};

/** Minimal CBOR decoder: unsigned ints, byte/text strings, arrays and maps, which is all an attestation holds. */
export function cbor(buf: Buffer): unknown {
  let i = 0;
  const take = (n: number) => {
    if (i + n > buf.length) throw new Error('cbor: truncated');
    const v = buf.subarray(i, i + n);
    i += n;
    return v;
  };
  const read = (): unknown => {
    const b = take(1)[0];
    const major = b >> 5;
    let n = b & 31;
    if (n === 24) n = take(1)[0];
    else if (n === 25) n = take(2).readUInt16BE();
    else if (n === 26) n = take(4).readUInt32BE();
    else if (n > 23) throw new Error('cbor: unsupported length');
    if (major === 0) return n;
    if (major === 2) return take(n);
    if (major === 3) return take(n).toString('utf8');
    if (major === 4) return Array.from({ length: n }, read);
    if (major === 5) {
      const o: Record<string, unknown> = {};
      for (let k = 0; k < n; k++) o[String(read())] = read();
      return o;
    }
    throw new Error('cbor: unsupported type');
  };
  return read();
}

// Apple's nonce extension 1.2.840.113635.100.8.2, then extnValue OCTET STRING { SEQUENCE { [1] { OCTET STRING(32) } } }.
const NONCE_EXT = Buffer.from('06092a864886f76364080204263024a1220420', 'hex');
const AAGUID_PROD = Buffer.from('appattest\0\0\0\0\0\0\0');
const AAGUID_DEV = Buffer.from('appattestdevelop');

const validAt = (c: X509Certificate, now: number) => Date.parse(c.validFrom) <= now && now <= Date.parse(c.validTo);

/**
 * Verifies an App Attest key attestation (Apple's steps 1-9:
 * https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server).
 * clientDataHash = SHA-256 of the challenge the app passed to attestKey. `development` also accepts the sandbox environment.
 */
export function verifyAppleAttestation(a: {
  attestation: string; // base64 CBOR from attestKeyAsync
  keyId: string; // base64 key id from generateKeyAsync
  clientDataHash: Buffer;
  appId: string; // TEAMID.bundleId
  now: number;
  development?: boolean;
}): string | null {
  let att: { fmt?: unknown; attStmt?: { x5c?: unknown }; authData?: unknown };
  try {
    att = cbor(Buffer.from(a.attestation, 'base64')) as typeof att;
  } catch {
    return 'malformed';
  }
  const { fmt, authData } = att;
  const x5c = att.attStmt?.x5c;
  if (fmt !== 'apple-appattest' || !Buffer.isBuffer(authData) || authData.length < 55) return 'malformed';
  if (!Array.isArray(x5c) || x5c.length < 2 || !x5c.every(Buffer.isBuffer)) return 'malformed';

  let leaf: X509Certificate, ca: X509Certificate;
  try {
    [leaf, ca] = x5c.map((d: Buffer) => new X509Certificate(d));
  } catch {
    return 'malformed cert';
  }
  const root = new X509Certificate(APPLE_ROOT);
  // 1. Chain: leaf <- intermediate <- Apple's App Attest root, all valid now.
  if (!ca.ca || !ca.checkIssued(root) || !ca.verify(root.publicKey)) return 'chain';
  if (!leaf.checkIssued(ca) || !leaf.verify(ca.publicKey)) return 'chain';
  if (![leaf, ca, root].every((c) => validAt(c, a.now))) return 'expired';
  // 2-4. The leaf's nonce extension must equal SHA-256(authData || clientDataHash), binding our challenge.
  const at = leaf.raw.indexOf(NONCE_EXT);
  if (at < 0) return 'nonce';
  const certNonce = leaf.raw.subarray(at + NONCE_EXT.length, at + NONCE_EXT.length + 32);
  if (!certNonce.equals(sha256(authData, a.clientDataHash))) return 'nonce';
  // 5. The key id is the SHA-256 of the leaf's public key (uncompressed EC point).
  const keyId = Buffer.from(a.keyId, 'base64');
  const jwk = leaf.publicKey.export({ format: 'jwk' });
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x ?? '', 'base64url'), Buffer.from(jwk.y ?? '', 'base64url')]);
  if (!sha256(point).equals(keyId)) return 'key id';
  // 6-9. authData: rpIdHash = SHA-256(app id), counter 0, App Attest environment, credential id = key id.
  if (!authData.subarray(0, 32).equals(sha256(a.appId))) return 'app id';
  if (authData.readUInt32BE(33) !== 0) return 'counter';
  const aaguid = authData.subarray(37, 53);
  if (!aaguid.equals(AAGUID_PROD) && !(a.development && aaguid.equals(AAGUID_DEV))) return 'environment';
  const len = authData.readUInt16BE(53);
  if (!authData.subarray(55, 55 + len).equals(keyId)) return 'credential id';
  return null;
}

type PlayVerdict = {
  requestDetails?: { requestPackageName?: string; requestHash?: string; nonce?: string };
  appIntegrity?: { appRecognitionVerdict?: string; packageName?: string };
  deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
};

/** Checks a decoded Play Integrity verdict (standard request; our nonce is the requestHash). */
export function checkPlayVerdict(p: PlayVerdict, nonce: string, packageName: string): string | null {
  if (p.requestDetails?.requestHash !== nonce) return 'nonce';
  if (p.requestDetails?.requestPackageName !== packageName || p.appIntegrity?.packageName !== packageName) return 'package';
  if (p.appIntegrity?.appRecognitionVerdict !== 'PLAY_RECOGNIZED') return `app ${p.appIntegrity?.appRecognitionVerdict ?? 'none'}`;
  if (!p.deviceIntegrity?.deviceRecognitionVerdict?.includes('MEETS_DEVICE_INTEGRITY')) return 'device';
  return null;
}
