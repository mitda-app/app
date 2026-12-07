// Run: node --test scripts/well-known.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const script = join(import.meta.dirname, 'well-known.mjs');
const PRINT = Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, '0')).join(':');

function run(fingerprint) {
  const out = mkdtempSync(join(tmpdir(), 'well-known-'));
  const env = { ...process.env, ANDROID_CERT_SHA256: fingerprint };
  if (fingerprint === undefined) delete env.ANDROID_CERT_SHA256;
  const result = spawnSync(process.execPath, [script, out], { env, encoding: 'utf8' });
  const file = join(out, '.well-known', 'assetlinks.json');
  const links = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const apple = existsSync(join(out, '.well-known', 'apple-app-site-association'));
  rmSync(out, { recursive: true });
  return { ...result, links, apple };
}

test('no fingerprint: the Apple file is written, the Android one is not, and the build says so loudly', () => {
  const r = run(undefined);
  assert.equal(r.status, 0);
  assert.equal(r.apple, true);
  assert.equal(r.links, null);
  assert.match(r.stderr, /NO assetlinks\.json/);
});

test('fingerprints: several, any case, spaces after the comma', () => {
  const r = run(`${PRINT}, ${PRINT.toUpperCase().replace('00', 'FF')}`);
  assert.equal(r.status, 0);
  assert.deepEqual(r.links[0].target.sha256_cert_fingerprints, [PRINT.toUpperCase(), PRINT.toUpperCase().replace('00', 'FF')]);
  assert.equal(r.links[0].target.package_name, 'de.mitda.app');
});

test('a value that is no SHA-256 fingerprint stops the build', () => {
  const r = run('not-a-fingerprint');
  assert.equal(r.status, 1);
  assert.equal(r.links, null);
});
