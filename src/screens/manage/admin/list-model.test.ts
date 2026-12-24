/// <reference types="node" />
// Run: node --test src/screens/manage/admin/list-model.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { arrange, grouped, nextSort } from './list-model.ts';

const rows = [
  { title: 'Café Süd', line: 'Hakt', group: 'a', tags: ['bad'], sort: [undefined, undefined, 3] },
  { title: 'Atomino', line: '10 Events', group: 'b', find: 'atomino.de', sort: [undefined, undefined, 10] },
  { title: 'Zebra', line: '9 Events', group: 'b' },
];
const titles = (r: { title: string }[]) => r.map((x) => x.title);

test('search reads title, line and what the row only finds by; accents do not matter', () => {
  assert.deepEqual(titles(arrange(rows, { text: 'cafe hakt' })), ['Café Süd']);
  assert.deepEqual(titles(arrange(rows, { text: 'atomino.de' })), ['Atomino']);
  assert.deepEqual(titles(arrange(rows, {})), ['Café Süd', 'Atomino', 'Zebra']);
  assert.deepEqual(titles(arrange(rows, { tag: 'bad' })), ['Café Süd']);
});

test('sorting: numbers as numbers, a row without a value last both ways, the given list untouched', () => {
  assert.deepEqual(titles(arrange(rows, { sort: { col: 1, dir: 1 } })), ['Zebra', 'Atomino', 'Café Süd']);
  assert.deepEqual(titles(arrange(rows, { sort: { col: 2, dir: 1 } })), ['Café Süd', 'Atomino', 'Zebra']);
  assert.deepEqual(titles(arrange(rows, { sort: { col: 2, dir: -1 } })), ['Atomino', 'Café Süd', 'Zebra']);
  assert.equal(rows[0].title, 'Café Süd');
});

test('the group that needs somebody comes first, the rest keeps its order; a column wins over it', () => {
  assert.deepEqual(titles(arrange(rows, { first: 'b' })), ['Atomino', 'Zebra', 'Café Süd']);
  assert.deepEqual(titles(arrange(rows, { first: 'b', sort: { col: 0, dir: -1 } })), ['Zebra', 'Café Süd', 'Atomino']);
});

test('a column goes up, down, off', () => {
  const up = nextSort(undefined, 1);
  assert.deepEqual(up, { col: 1, dir: 1 });
  assert.deepEqual(nextSort(up, 1), { col: 1, dir: -1 });
  assert.equal(nextSort({ col: 1, dir: -1 }, 1), undefined);
  assert.deepEqual(nextSort(up, 0), { col: 0, dir: 1 });
});

test('groups keep the rows order', () => {
  assert.deepEqual(
    grouped(rows).map((g) => [g.name, g.rows.length]),
    [
      ['a', 1],
      ['b', 2],
    ],
  );
});
