/// <reference types="node" />
// Run: node --test src/utils/age.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { birthYears, parseBirth, serializeBirth } from './age.ts';

test('a stored birth survives the round trip', () => {
  assert.deepEqual(parseBirth(serializeBirth({ year: 2007, month: 3 })), { year: 2007, month: 3 });
  assert.deepEqual(parseBirth('1999-12'), { year: 1999, month: 12 });
});

test('anything else counts as not answered', () => {
  for (const raw of [null, undefined, '', '2007', '2007-0', '2007-13', '2007-3-1', 'x-3', '2007-1.5', '-']) {
    assert.equal(parseBirth(raw), undefined, String(raw));
  }
});

test('the year list runs from 10 to 100 years back, youngest first', () => {
  const years = birthYears(Date.UTC(2026, 10, 26));
  assert.equal(years[0], 2016);
  assert.equal(years.at(-1), 1926);
  assert.equal(years.length, 91);
});
