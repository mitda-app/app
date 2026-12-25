// Run: node --test scripts/version-check.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSemver, ships, untold } from './version-check.mjs';

test('what ships', () => {
  for (const p of ['src/app/_layout.tsx', 'convex/feed.ts', 'app.json', 'package-lock.json', 'scripts/web-server.mjs', 'scripts/lib/serve.mjs']) assert.ok(ships(p), p);
  for (const p of ['docs/tech/RELEASE.md', 'scripts/api-check.mjs', 'graphify-out/graph.json', 'package.json', 'CLAUDE.md', 'app.json.bak']) assert.ok(!ships(p), p);
});

test('semver', () => {
  assert.ok(isSemver('1.1.0'));
  for (const v of ['1.1', 'v1.1.0', '1.1.0-beta', '']) assert.ok(!isSemver(v), v);
});

test('every version is in the changelog, told or quiet', () => {
  const releases = [{ version: '1.2.0', date: '2026-12-25', quiet: true }];
  assert.equal(untold('1.2.0', releases), null);
  assert.match(untold('1.3.0', releases), /1\.3\.0 has no entry/);
});
