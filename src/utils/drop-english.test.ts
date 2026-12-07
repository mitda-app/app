/// <reference types="node" />
// Run: node --test src/utils/drop-english.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { enArg, englishShown, NO_EDITS } from './drop-english.ts';

const a = { kind: 'event', id: 'a' };
const b = { kind: 'place', id: 'b' };

test('the fields show the server\'s English as it arrives, under what the admin changed', () => {
  // Opened before the translation was there: empty.
  assert.deepEqual(englishShown({ items: [a, b], en: null }, NO_EDITS), { title: '', intro: '', blurbs: { 'event:a': '', 'place:b': '' } });
  // It arrives while the editor is open: it shows, without a remount.
  const drop = { items: [a, b], en: { title: 'Out you go', intro: 'Five picks.', blurbs: ['Loud.', 'Quiet.'] } };
  assert.deepEqual(englishShown(drop, NO_EDITS), { title: 'Out you go', intro: 'Five picks.', blurbs: { 'event:a': 'Loud.', 'place:b': 'Quiet.' } });
  // An edit stays on top of it, field by field.
  assert.deepEqual(englishShown(drop, { title: 'Get out', blurbs: { 'place:b': 'Calm.' } }), { title: 'Get out', intro: 'Five picks.', blurbs: { 'event:a': 'Loud.', 'place:b': 'Calm.' } });
  assert.equal(englishShown(undefined, NO_EDITS).title, '');
});

test('a save sends only the English that was edited', () => {
  assert.deepEqual(enArg(NO_EDITS, [a, b]), {});
  assert.deepEqual(enArg({ title: 'Get out', blurbs: {} }, [a, b]), { en: { title: 'Get out' } });
  assert.deepEqual(enArg({ blurbs: { 'place:b': 'Calm.' } }, [a, b]), { en: { blurbs: [null, 'Calm.'] } });
  // In the picks' order as it is now, whatever it was when the edit was made.
  assert.deepEqual(enArg({ intro: '', blurbs: { 'place:b': 'Calm.' } }, [b, a]), { en: { intro: '', blurbs: ['Calm.', null] } });
  // An emptied title is no edit; an edit to a pick that was taken out is none either.
  assert.deepEqual(enArg({ title: '  ', blurbs: { 'event:gone': 'x' } }, [a]), {});
});
