import assert from 'node:assert/strict';
import test from 'node:test';

import { de, en } from './partners.ts';

const marks = (o: object, path = ''): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? (v.includes('[[') || v.includes(']]') ? [`${path}${k}:${v}`] : []) : marks(v, `${path}${k}.`)));

test('a line of the partner pages has one marked word, on one line, in both languages', () => {
  const [a, b] = [marks(de), marks(en)];
  for (const line of [...a, ...b]) assert.match(line, /^[^[\]]*\[\[[^[\]\n]+\]\][^[\]]*$/, line);
  assert.deepEqual(b.map((l) => l.split(':')[0]), a.map((l) => l.split(':')[0]));
});
