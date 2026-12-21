/// <reference types="node" />
// Run: node --test src/screens/manage/campaign-start.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { firstNight } from './campaign-start.ts';

const monday = new Date(2027, 0, 4, 20).getTime(); // a Monday evening

test('a round begins on the first picked weekday from the start on', () => {
  assert.equal(firstNight(monday, [1, 3]), monday);
  assert.equal(new Date(firstNight(monday, [3])).getDate(), 6);
  assert.equal(new Date(firstNight(monday, [7])).getDate(), 10);
  assert.equal(firstNight(monday, []), monday);
});
