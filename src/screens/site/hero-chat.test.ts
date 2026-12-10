/// <reference types="node" />
// Run: node --test src/screens/site/hero-chat.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { de, en } from '../../i18n/site.ts';
import { MAX_LETTERS, RUN, START, step, type At } from './hero-chat.ts';

const text = (at: At) => de.hero.says[RUN[at.run][1]];

test('it types every objection after the first to its last letter, answers each, and rests where it began', () => {
  let at = START;
  let ms = 0;
  const answered: string[] = [];
  for (let next = step(at, text(at), 0.5); next; next = step(at, text(at), 0.5)) {
    ms += next[0];
    at = next[1];
    if (at.phase === 'type') assert.ok(at.typed <= text(at).length);
    if (at.phase === 'hold') {
      assert.equal(at.typed, text(at).length);
      answered.push(RUN[at.run][1]);
    }
  }
  assert.deepEqual(answered, ['money', 'home', 'on']);
  assert.deepEqual(RUN[0], RUN[RUN.length - 1]);
  assert.ok(ms < 30_000, `${ms} ms`);
});

test('every objection has its friend and fits one line, in both languages', () => {
  for (const [who, say] of RUN)
    for (const lang of [de, en]) {
      assert.ok(lang.hero.names[who]);
      assert.ok(lang.hero.says[say].length <= MAX_LETTERS, lang.hero.says[say]);
    }
});
