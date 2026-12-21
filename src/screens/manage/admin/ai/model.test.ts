/// <reference types="node" />
// Run: node --test src/screens/manage/admin/ai/model.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { JUDGED } from '../../../../../convex/lib/memory.ts';
import { ROUTES } from '../../../../../convex/lib/reader.ts';
import { de } from '../../../../i18n/manage/ai.ts';
import { GROUPS, quoted, shortValue, TASK_ICON, weakest } from './model.ts';

test('every task of the backend has its place, icon and words on the page KI', () => {
  const shown = Object.values(GROUPS).flat() as string[];
  for (const task of [...Object.keys(ROUTES), ...JUDGED]) {
    assert.ok(shown.includes(task), `add "${task}" to GROUPS and TASK_ICON in admin/ai/model.ts`);
    assert.ok(task in de.tasks, `add "${task}" to tasks in src/i18n/manage/ai.ts`);
  }
  assert.deepEqual([...shown].sort(), Object.keys(TASK_ICON).sort());
});

test('the task named on top is the one people change most, once enough was decided', () => {
  const row = (task: string, kept: number, changed: number) => ({ task, last: [...Array<boolean>(kept).fill(true), ...Array<boolean>(changed).fill(false)] });
  assert.equal(weakest([row('a', 9, 1), row('b', 6, 4), row('c', 0, 3)])?.task, 'b'); // c: three are too few
  assert.equal(weakest([row('a', 10, 0)]), undefined);
  assert.equal(weakest([]), undefined);
});

test('values fit a line', () => {
  assert.equal(shortValue('url', 'https://www.haus.example/de/programm/'), '…/programm');
  assert.equal(shortValue('url', 'https://www.haus.example/'), 'haus.example');
  assert.equal(shortValue('startsAt', '2026-12-05 19:00'), '5.12. 19:00');
  assert.equal(shortValue('startsAt', '19:00'), '19:00');
  assert.equal(shortValue('description', 'wort '.repeat(60)).length, 90);
  assert.equal(quoted('„Einlass“ ist nie der Beginn.'), 'Einlass');
  assert.equal(quoted('Krimi-Dinner weglassen.'), undefined);
});
