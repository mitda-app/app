import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromWallClock } from '../../convex/lib/time.ts';
import { lineOpen } from './help-lines.ts';

// December 2026: the 7th is a Monday.
const at = (d: number, h: number, min = 0) => fromWallClock(2026, 12, d, h, 'Europe/Berlin', min);

test('emergency numbers always answer', () => {
  assert.ok(lineOpen('emergency', at(7, 4)));
  assert.ok(lineOpen('police', at(7, 12)));
});

test('Heimwegtelefon: Sun.–Thu. 21–24, Fri. and Sat. 21–3', () => {
  assert.ok(!lineOpen('heimweg', at(7, 20, 59))); // Monday
  assert.ok(lineOpen('heimweg', at(7, 21)));
  assert.ok(lineOpen('heimweg', at(7, 23, 59)));
  assert.ok(!lineOpen('heimweg', at(8, 0, 30))); // Tuesday morning after Monday night
  assert.ok(lineOpen('heimweg', at(11, 22))); // Friday
  assert.ok(lineOpen('heimweg', at(12, 2, 59))); // Saturday morning
  assert.ok(!lineOpen('heimweg', at(12, 3)));
  assert.ok(lineOpen('heimweg', at(13, 1))); // Sunday morning after Saturday night
  assert.ok(lineOpen('heimweg', at(13, 21))); // Sunday evening
  assert.ok(!lineOpen('heimweg', at(14, 1))); // Monday morning after Sunday night
});

test('Nummer gegen Kummer: Mon.–Sat. 14–20', () => {
  assert.ok(lineOpen('kummer', at(7, 14)));
  assert.ok(!lineOpen('kummer', at(7, 13, 59)));
  assert.ok(!lineOpen('kummer', at(7, 20)));
  assert.ok(lineOpen('kummer', at(12, 19, 59))); // Saturday
  assert.ok(!lineOpen('kummer', at(13, 15))); // Sunday
});
