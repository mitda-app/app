/// <reference types="node" />
// Run: node --test convex/lib/updates.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildManifest, updateResponse } from './updates.ts';

const asset = { hash: 'h1', key: 'k1', contentType: 'image/png', fileExtension: '.png' };

test('manifest: every asset gets its URL, createdAt is ISO, the config rides in extra', () => {
  const m = buildManifest({
    id: 'u1',
    createdAt: Date.UTC(2026, 11, 18),
    runtimeVersion: 'fp',
    launchAsset: { hash: 'js', key: 'bundle', contentType: 'application/javascript' },
    assets: [asset],
    expoClient: { name: 'mitda' },
    urlOf: (h) => `https://s/${h}`,
  });
  assert.equal(m.createdAt, '2026-12-18T00:00:00.000Z');
  assert.equal(m.launchAsset.url, 'https://s/js');
  assert.deepEqual(m.assets, [{ ...asset, url: 'https://s/h1' }]);
  assert.deepEqual(m.extra, { expoClient: { name: 'mitda' } });
});

test('no update: 204, no body', () => {
  const r = updateResponse(undefined, 'a', 'a');
  assert.equal(r.status, 204);
  assert.equal(r.body, null);
  assert.equal(r.headers['expo-protocol-version'], '1');
});

test('an update: one multipart manifest part', () => {
  const r = updateResponse({ manifest: '{"id":"u1"}', createdAt: 0 }, 'a', 'a');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'] ?? '', /^multipart\/mixed; boundary=/);
  assert.match(r.body ?? '', /name="manifest"\r\n\r\n\{"id":"u1"\}\r\n--mitda-update--\r\n$/);
});

test('roll-back: only a build on a downloaded update is sent back to its own bundle', () => {
  const back = updateResponse({ manifest: null, createdAt: Date.UTC(2026, 0, 1) }, 'downloaded', 'embedded');
  assert.equal(back.status, 200);
  assert.match(back.body ?? '', /name="directive"/);
  assert.match(back.body ?? '', /"type":"rollBackToEmbedded","parameters":\{"commitTime":"2026-01-01T00:00:00.000Z"\}/);
  assert.equal(updateResponse({ manifest: null, createdAt: 0 }, 'embedded', 'embedded').status, 204);
});
