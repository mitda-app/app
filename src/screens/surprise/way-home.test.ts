/// <reference types="node" />
// Run: node --test src/screens/surprise/way-home.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Connection } from '@convex/lib/transit';
import { homeCheck, LEAVE_BUFFER_MS } from './way-home.ts';

const MIN = 60_000;
const at = (s: string) => Date.parse(s);
const NOW = at('2026-11-27T19:00:00+01:00');
const last: Connection = { departs: at('2026-11-27T23:35:00+01:00'), arrives: 0, stop: 'Zentralhaltestelle', walkMin: 5, changes: 0, lines: [], live: false };
const leave = last.departs - 5 * MIN - LEAVE_BUFFER_MS; // 23:20

test('an evening ending before the walk to the last connection fits', () => {
  assert.deepEqual(homeCheck({ kind: 'last', last }, leave, NOW), { kind: 'fits', last });
});

test('an evening running past it is late and rebuilds to end in time', () => {
  assert.deepEqual(homeCheck({ kind: 'last', last }, at('2026-11-28T01:00:00+01:00'), NOW), { kind: 'late', last, endBy: leave });
});

test('no rebuild when less than an hour of evening would be left', () => {
  const late = homeCheck({ kind: 'last', last }, at('2026-11-28T01:00:00+01:00'), leave - 30 * MIN);
  assert.equal(late?.kind, 'late');
  assert.equal(late && 'endBy' in late ? late.endBy : 'x', undefined);
});

test('nothing tonight anymore, walk, unknown and kinds added later', () => {
  assert.deepEqual(homeCheck({ kind: 'gone', first: last }, leave, NOW), { kind: 'gone', first: last });
  assert.equal(homeCheck({ kind: 'walk', walkMin: 20 }, leave, NOW), undefined);
  assert.equal(homeCheck({ kind: 'unknown' }, leave, NOW), undefined);
  assert.equal(homeCheck({ kind: 'unpublished', until: 0 } as never, leave, NOW), undefined);
  assert.equal(homeCheck(undefined, leave, NOW), undefined);
});
