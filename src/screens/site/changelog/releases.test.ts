/// <reference types="node" />
// Run: node --test src/screens/site/changelog/releases.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { RELEASES, toldTo } from './releases.ts';

const number = (v: string) => v.split('.').reduce((n, part) => n * 10000 + Number(part), 0);

test('newest first, each version once, real days', () => {
  RELEASES.forEach((r, i) => {
    assert.match(r.version, /^\d+\.\d+\.\d+$/);
    assert.equal(new Date(`${r.date}T00:00:00Z`).toISOString().slice(0, 10), r.date, r.version);
    const older = RELEASES[i + 1];
    if (older) assert.ok(number(r.version) > number(older.version) && r.date >= older.date, `${r.version} after ${older.version}`);
  });
});

test('the texts can stand in public', () => {
  for (const r of toldTo('all'))
    for (const text of [r.de, r.en, ...r.changes.flatMap((c) => [c.de, c.en])]) {
      assert.ok(text.trim(), r.version);
      assert.doesNotMatch(text, /!|convex|expo\b|react native|claude|sicherheitslücke|vulnerab/i, `${r.version}: ${text}`);
    }
});

test('a reader sees only their changes, and no quiet version', () => {
  const places = toldTo('places');
  assert.ok(places.length > 0 && places.every((r) => r.changes.length > 0 && r.changes.every((c) => c.for === 'places')));
  assert.ok(toldTo('all').every((r) => !('quiet' in r)));
});
