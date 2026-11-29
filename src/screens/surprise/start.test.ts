/// <reference types="node" />
// Run: node --test src/screens/surprise/start.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CITY_TZ as TZ } from '../../../convex/lib/time.ts';
import { startHours } from './start.ts';

const at = (s: string) => Date.parse(s);
const clock = (ms: number) => new Date(ms).toLocaleTimeString('de-DE', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });

test('afternoon: every hour from 18 to 23, starting at 19:00', () => {
  const { hours, initial } = startHours(at('2026-11-28T15:10:00+01:00'), TZ);
  assert.deepEqual(hours.map(clock), ['18:00', '19:00', '20:00', '21:00', '22:00', '23:00']);
  assert.equal(clock(initial!), '19:00');
});

test('evening: only the hours ahead, starting now', () => {
  const { hours, initial } = startHours(at('2026-11-28T20:00:00+01:00'), TZ);
  assert.deepEqual(hours.map(clock), ['21:00', '22:00', '23:00']);
  assert.equal(initial, undefined);
});

test('after midnight: only now', () => {
  assert.deepEqual(startHours(at('2026-11-29T00:30:00+01:00'), TZ), { hours: [], initial: undefined });
});
