/// <reference types="node" />
// Run: node --test convex/lib/program.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groupProgram, isLive, slotEnd } from './program.ts';

const H = 3_600_000;
const at = (day: number, hour: number) => Date.UTC(2027, 5, day, hour);
// The night runs to 06:00: an act at 01:00 belongs to the evening before.
const night = (ms: number) => new Date(ms - 6 * H).toISOString().slice(0, 10);

const slots = [
  { title: 'Late DJ', startsAt: at(5, 1), stage: 'Zelt' },
  { title: 'Opener', startsAt: at(4, 16), stage: 'Hauptbühne' },
  { title: 'Headliner', startsAt: at(4, 21), endsAt: at(4, 23), stage: 'Hauptbühne' },
  { title: 'Lesung', startsAt: at(4, 17), stage: 'Zelt' },
  { title: 'Frühschoppen', startsAt: at(5, 11) },
];

test('groupProgram: by night, then by stage in order of first act', () => {
  const days = groupProgram(slots, night);
  assert.deepEqual(days.map((d) => d.day), ['2027-06-04', '2027-06-05']);
  assert.deepEqual(days[0].stages.map((s) => [s.stage, s.slots.map((x) => x.title)]), [
    ['Hauptbühne', ['Opener', 'Headliner']],
    ['Zelt', ['Lesung', 'Late DJ']],
  ]);
  assert.deepEqual(days[1].stages, [{ stage: null, slots: [slots[4]] }]);
});

test('slotEnd / isLive: the end, else an hour, else the next act on that stage', () => {
  assert.equal(slotEnd(slots[2], slots), at(4, 23));
  assert.equal(slotEnd(slots[1], slots), at(4, 17)); // an hour; the headliner is later
  const tight = [{ title: 'A', startsAt: at(4, 16), stage: 'X' }, { title: 'B', startsAt: at(4, 16) + H / 2, stage: 'X' }];
  assert.equal(slotEnd(tight[0], tight), tight[1].startsAt);
  assert.equal(isLive(slots[2], slots, at(4, 22)), true);
  assert.equal(isLive(slots[2], slots, at(4, 23)), false);
  assert.equal(isLive(slots[1], slots, at(4, 15)), false);
});
