import assert from 'node:assert/strict';
import { test } from 'node:test';

import { titleVariant } from './title-fit.ts';

test('titleVariant: the largest step at which the title fits in two lines with whole words', () => {
  assert.equal(titleVariant('Satir'), 'display');
  assert.equal(titleVariant('Good Feeling'), 'display');
  assert.equal(titleVariant('Clubkino Siegmar'), 'display');
  // "Griechisches" has 12 letters and fits a line; three words need three lines at the largest size.
  assert.equal(titleVariant('Griechisches Restaurant Athen'), 'displayMedium');
  assert.equal(titleVariant('Weihnachtsmarkt-Eröffnung mit Posaunenchor'), 'displaySmall');
  // One word wider than the largest line steps down before it is hyphenated.
  assert.equal(titleVariant('Weihnachtsmarkt'), 'displayMedium');
  // Too long for any step: the smallest, and it wraps on.
  assert.equal(titleVariant('Good Feeling - Die 2010er Party Dez 26 mit allen Hits'), 'displaySmall');
});
