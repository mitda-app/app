/// <reference types="node" />
// Run: node --test convex/lib/jobs.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { isBroken, isLate, JOB_NAMES, jobsPush } from './jobs.ts';
import { DAY, HOUR, MIN } from './time.ts';

const now = 1000 * DAY;

test('every cron is watched, and nothing else', () => {
  const crons = readFileSync(join(import.meta.dirname, '..', 'crons.ts'), 'utf8');
  const watched = [...crons.matchAll(/watched\('(?:mutation|action)', '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(watched.sort(), [...JOB_NAMES].sort());
  // The watch itself is the one job that is not wrapped.
  assert.equal([...crons.matchAll(/^crons\.\w+\(/gm)].length, watched.length + 1);
});

test('late: its rhythm plus a grace', () => {
  assert.equal(isLate('apply flag schedules', { okAt: now - 10 * MIN }, now), false);
  assert.equal(isLate('apply flag schedules', { okAt: now - 12 * MIN }, now), true);
  assert.equal(isLate('weather sync', { okAt: now - 119 * MIN }, now), false);
  assert.equal(isLate('weather sync', { okAt: now - 121 * MIN }, now), true);
  assert.equal(isLate('retention', { okAt: now - 25 * HOUR }, now), false);
  assert.equal(isLate('retention', { okAt: now - 27 * HOUR }, now), true);
});

test('broken: a failed daily job at once, an hourly one after its grace', () => {
  assert.equal(isBroken('retention', { okAt: now - HOUR, error: 'x' }, now), true);
  assert.equal(isBroken('weather sync', { okAt: now - HOUR, error: 'x' }, now), false);
});

test('one push for all of them', () => {
  assert.equal(jobsPush([], true), null);
  assert.deepEqual(jobsPush(['weather sync'], true), { title: 'Ein Ablauf hängt', body: 'Wetter holen' });
  assert.deepEqual(jobsPush(['weather sync', 'hype', 'retention'], false), { title: '3 Abläufe laufen wieder', body: 'Wetter holen und 2 weitere' });
});
