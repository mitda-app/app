/// <reference types="node" />
// Run: node --test convex/lib/weather.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { classify, dayWindow, forecastWrites, meanTemp, skyOf, tonightWindow, weatherBadge, weatherFactor, type ForecastRow } from './weather.ts';

const H = 3_600_000;
const NOW = Date.UTC(2026, 6, 10, 16); // 18:00 in Berlin
const row = (i: number, r: Partial<ForecastRow> = {}): ForecastRow => ({
  hour: NOW + i * H,
  temp: 20,
  precipProbability: 10,
  gust: 20,
  alert: false,
  fetchedAt: NOW,
  ...r,
});

test('classifies by the worst hour in the window', () => {
  const rows = [row(0), row(1, { precipProbability: 70 }), row(5, { temp: 2 })];
  assert.equal(classify(rows, NOW, NOW + 2 * H, NOW), 'bad');
  assert.equal(classify([row(0, { gust: 65 })], NOW, NOW + H, NOW), 'bad');
  assert.equal(classify([row(0, { alert: true })], NOW, NOW + H, NOW), 'bad');
  assert.equal(classify([row(0, { temp: 3 })], NOW, NOW + H, NOW), 'cold');
  assert.equal(classify([row(0)], NOW, NOW + H, NOW), 'good');
  assert.equal(classify([row(0, { temp: 12 })], NOW, NOW + H, NOW), 'neutral');
});

test('an event starting mid-hour still uses that hour', () => {
  assert.equal(classify([row(0, { precipProbability: 90 })], NOW + H / 2, NOW + 2 * H, NOW), 'bad');
});

test('stale or missing data skips weather', () => {
  assert.equal(classify([], NOW, NOW + H, NOW), null);
  assert.equal(classify([row(0, { fetchedAt: NOW - 7 * H })], NOW, NOW + H, NOW), null);
  assert.equal(weatherFactor(null, 'outdoor'), 1);
  assert.equal(weatherBadge(null, 'outdoor'), null);
});

test('rain demotes outdoor and badges it, indoor gets a boost', () => {
  assert.ok(weatherFactor('bad', 'outdoor') < 1 && weatherFactor('bad', 'indoor') > 1);
  assert.equal(weatherBadge('bad', 'outdoor'), 'rain');
  assert.equal(weatherBadge('good', 'outdoor'), 'sun');
  assert.equal(weatherBadge('bad', 'indoor'), null);
  assert.equal(weatherBadge('cold', 'outdoor'), 'cold');
  assert.equal(weatherBadge('cold', 'indoor'), null);
  assert.equal(weatherBadge('neutral', 'outdoor'), null);
  assert.equal(meanTemp([row(0, { temp: 1 }), row(1, { temp: 4 })], NOW, NOW + 2 * H), 3);
  assert.equal(meanTemp([], NOW, NOW + H), null);
});

test('tonight window is 18–24 city time, or the next 3 h after midnight', () => {
  const [from, to] = tonightWindow(Date.UTC(2026, 6, 10, 10), 'Europe/Berlin');
  assert.equal(from, Date.UTC(2026, 6, 10, 16));
  assert.equal(to, Date.UTC(2026, 6, 10, 22));
  const late = Date.UTC(2026, 6, 10, 23); // 01:00 Berlin
  assert.deepEqual(tonightWindow(late, 'Europe/Berlin'), [late, late + 3 * H]);
});

test('forecastWrites: only new, changed or long-unwritten hours are written; hours gone from the forecast drop', () => {
  const H = 3_600_000;
  const row = (hour: number, temp: number) => ({ hour, temp, precipProbability: 10, gust: 20, condition: 'dry', alert: false });
  const old = [
    { ...row(0, 10), fetchedAt: 0, _id: 'a' },
    { ...row(H, 10), fetchedAt: 0, _id: 'b' },
    { ...row(2 * H, 10), fetchedAt: 0, _id: 'c' },
  ];
  const { write, drop } = forecastWrites(old, [row(H, 10), row(2 * H, 12), row(3 * H, 9)], H);
  assert.deepEqual(write.map((w) => [w.row.hour, w.old?._id]), [[2 * H, 'c'], [3 * H, undefined]]);
  assert.deepEqual(drop.map((r) => r._id), ['a']);
  // Unchanged for over 3 h: rewritten, so the data never looks stale.
  assert.deepEqual(forecastWrites(old, [row(H, 10)], 3 * H + 1).write.map((w) => w.old?._id), ['b']);
});

test('dayWindow: the picked day, never a whole weekend', () => {
  const iso = (ms: number) => new Date(ms).toISOString();
  assert.deepEqual(dayWindow('tonight', NOW, 'Europe/Berlin'), tonightWindow(NOW, 'Europe/Berlin'));
  // Friday 10 July, 18:00: tomorrow's evening is Saturday 18:00 to midnight (UTC+2).
  assert.deepEqual(dayWindow('tomorrow', NOW, 'Europe/Berlin')!.map(iso), ['2026-07-11T16:00:00.000Z', '2026-07-11T22:00:00.000Z']);
  assert.deepEqual(dayWindow('day3', NOW, 'Europe/Berlin')!.map(iso), ['2026-07-13T16:00:00.000Z', '2026-07-13T22:00:00.000Z']);
  // After midnight "tomorrow" is the day that has just begun.
  assert.deepEqual(dayWindow('tomorrow', NOW + 8 * H, 'Europe/Berlin')!.map(iso), ['2026-07-11T16:00:00.000Z', '2026-07-11T22:00:00.000Z']);
  assert.equal(dayWindow('weekend', NOW, 'Europe/Berlin'), null);
  assert.equal(dayWindow('week', NOW, 'Europe/Berlin'), null);
});

test('skyOf: most hours decide, the roughest one in bad weather', () => {
  const sky = (...icons: (string | null)[]) => icons.map((icon, i) => ({ ...row(i), icon }));
  const all = [NOW, NOW + 6 * H] as const;
  assert.equal(skyOf(sky('cloudy', 'cloudy', 'rain'), ...all, 'neutral'), 'cloudy');
  assert.equal(skyOf(sky('cloudy', 'cloudy', 'rain'), ...all, 'bad'), 'rain');
  assert.equal(skyOf(sky('clear-night', 'partly-cloudy-night'), ...all, 'good'), 'partly'); // a tie: the rougher one
  assert.equal(skyOf(sky('cloudy', 'cloudy'), ...all, 'bad'), 'cloudy'); // bad by a warning only: nothing rougher to say
  assert.equal(skyOf(sky('thunderstorm', 'rain', 'rain'), ...all, 'bad'), 'thunder');
  assert.equal(skyOf(sky('rain'), NOW + 2 * H, NOW + 3 * H, 'bad'), null); // outside the window
  assert.equal(skyOf(sky(null, 'something-new'), ...all, 'neutral'), null);
});
