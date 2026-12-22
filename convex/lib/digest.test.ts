/// <reference types="node" />
// Run: node --test convex/lib/digest.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { daysSince, digestLine, stuckFirst, thinDays } from './digest.ts';
import { DAY } from './time.ts';

const none = { requests: 0, review: 0, placeChanges: 0, awareness: 0, messages: 0, reports: 0, mail: 0, repairs: 0, guesses: 0, flags: 0 };

test('the line names what waits, who is stuck longest and the thin days', () => {
  assert.equal(
    digestLine({ ...none, review: 5, messages: 2 }, [{ name: 'Café Moskau', stage: 'first', days: 5 }], ['Dienstag']),
    '7 warten auf dich · Café Moskau hängt seit 5 Tagen · Dienstag ist dünn',
  );
  assert.equal(digestLine({ ...none, reports: 1 }, [], []), '1 wartet auf dich');
  assert.equal(digestLine(none, [], ['Dienstag', 'Mittwoch']), 'Dienstag und Mittwoch sind dünn');
  assert.equal(digestLine(none, [], ['Montag', 'Dienstag', 'Mittwoch']), '3 Tage sind dünn');
});

test('nothing waits, nobody stuck past 2 days, no thin day: nothing to send', () => {
  assert.equal(digestLine(none, [{ name: 'A', stage: 'profile', days: 2 }], []), null);
});

test('thin days by weekday name, each once', () => {
  // 2026-12-01 is a Tuesday.
  assert.deepEqual(thinDays([{ date: '2026-12-01', count: 2 }, { date: '2026-12-02', count: 3 }, { date: '2026-12-08', count: 0 }]), ['Dienstag']);
});

test('stuck longest first, live venues after them by name', () => {
  const rows = [
    { name: 'B', stage: 'live' as const, at: 1 },
    { name: 'C', stage: 'first' as const, at: 50 },
    { name: 'A', stage: 'live' as const, at: 99 },
    { name: 'D', stage: 'hidden' as const, at: 10 },
    { name: 'E', stage: null, at: 0 },
  ];
  assert.deepEqual(stuckFirst(rows).map((r) => r.name), ['D', 'C', 'A', 'B', 'E']);
});

test('daysSince counts whole days', () => {
  assert.equal(daysSince(10 * DAY + 5, 5 * DAY), 5);
  assert.equal(daysSince(0, DAY), 0);
});
