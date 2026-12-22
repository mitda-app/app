import assert from 'node:assert/strict';
import test from 'node:test';

import { linkName, note } from './ask-note.ts';

const say = { question: (s: string) => `${s}?`, option: (_: string, o: string) => o.toUpperCase(), field: (id: string) => id };

test('the note lists what was answered, in the order it was offered, and skips the rest', () => {
  const steps = [
    { id: 'goal', options: ['a', 'b', 'c'], multi: true },
    { id: 'when', options: ['now'] },
    { id: 'who', fields: [{ id: 'email' }, { id: 'link', optional: true }, { id: 'call', optional: true }] },
  ];
  assert.equal(note(steps, { goal: ['c', 'a'] }, { email: 'x@y.de', link: ' mitda.de ', call: ' ' }, say), 'goal? A, C\nlink: mitda.de');
  assert.equal(note(steps, {}, {}, say), '');
});

test('linkName: a name from a link is one short line', () => {
  assert.equal(linkName(undefined), '');
  assert.equal(linkName(['  Fritz\n Kola ', 'x']), 'Fritz Kola');
  assert.equal(linkName('a'.repeat(90)).length, 40);
});
