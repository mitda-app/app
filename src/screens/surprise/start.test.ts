/// <reference types="node" />
// Run: node --test src/screens/surprise/start.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CITY_TZ as TZ } from '../../../convex/lib/time.ts';
import { dayOfStart, startDays, startHours, startOn } from './start.ts';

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

test('the day menu: tonight, then the days the programme reaches, a week at most', () => {
  const now = at('2026-11-28T15:10:00+01:00'); // a Saturday
  const day = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { timeZone: TZ, weekday: 'short' });
  assert.deepEqual(startDays(now, TZ, undefined).map(day), ['Sa']);
  assert.deepEqual(startDays(now, TZ, at('2026-12-01T20:00:00+01:00')).map(day), ['Sa', 'So', 'Mo', 'Di']);
  assert.equal(startDays(now, TZ, at('2027-06-01T20:00:00+02:00')).length, 7);
  // After midnight the night that is still on comes first, then today.
  assert.deepEqual(startDays(at('2026-11-29T00:30:00+01:00'), TZ, at('2026-11-29T20:00:00+01:00')).map(day), ['Sa', 'So']);
});

test('another day: every hour, starting at 19:00, and no "Jetzt"', () => {
  const now = at('2026-11-28T20:00:00+01:00');
  const [tonight, sunday] = startDays(now, TZ, at('2026-11-29T20:00:00+01:00'));
  const { hours, initial } = startHours(now, TZ, sunday);
  assert.deepEqual(hours.map(clock), ['18:00', '19:00', '20:00', '21:00', '22:00', '23:00']);
  assert.equal(clock(initial!), '19:00');
  // From "Jetzt" to Sunday: 19:00 there. From 22:00 tonight: 22:00 there. Back to tonight: the hour, or "Jetzt".
  const sun19 = startOn(sunday, undefined, now, TZ)!;
  assert.equal(new Date(sun19).toISOString(), '2026-11-29T18:00:00.000Z');
  assert.equal(clock(startOn(sunday, at('2026-11-28T22:00:00+01:00'), now, TZ)!), '22:00');
  assert.equal(startOn(tonight, undefined, now, TZ), undefined);
  assert.equal(clock(startOn(tonight, sun19, now, TZ)!), '19:00');
  // The day a start belongs to; a start that has passed counts as tonight.
  assert.equal(dayOfStart([tonight, sunday], sun19, now, TZ), sunday);
  assert.equal(dayOfStart([tonight, sunday], undefined, now, TZ), tonight);
  assert.equal(dayOfStart([tonight, sunday], at('2026-11-28T19:00:00+01:00'), now, TZ), tonight);
});
