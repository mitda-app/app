/// <reference types="node" />
// Run: node --test src/utils/giveaway.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { confirmBy } from '../../convex/lib/giveaway.ts';
import { DAY, HOUR } from '../../convex/lib/time.ts';
import { answerSpan, openGiveaway, prizeText, sentence, standing } from './giveaway.ts';

test('open until the draw; a row from an older backend has none', () => {
  const g = { prize: 'Tickets', count: 3, drawAt: 100 };
  assert.equal(openGiveaway(g, 99), g);
  assert.equal(openGiveaway(g, 100), null);
  assert.equal(openGiveaway(undefined, 0), null);
});

test('the prize in words', () => {
  assert.equal(prizeText(10, 'Tickets'), '10 Tickets');
  assert.equal(prizeText(1, 'Tickets'), '1 Ticket');
  assert.equal(prizeText(1, 'Bandshirts'), '1 × Bandshirts');
  assert.equal(sentence('Eintritt für 5 €'), 'Eintritt für 5 €.');
  assert.equal(sentence('Bis dann!'), 'Bis dann!');
});

test('the clock is ahead of the server: a missed deadline is gone, after the last call nobody waits', () => {
  const g = { confirmBy: 50, lastCall: 80 };
  assert.equal(standing('won', g, 49), 'won');
  assert.equal(standing('won', g, 50), 'gone');
  assert.equal(standing('coming', g, 90), 'coming');
  assert.equal(standing('waiting', g, 79), 'waiting');
  assert.equal(standing('waiting', g, 80), 'lost');
});

test('the ring is full when the wave begins, as the server set its deadline', () => {
  for (const left of [9 * HOUR, 30 * HOUR, 5 * DAY]) assert.equal(answerSpan(confirmBy(0, left)!, left), confirmBy(0, left));
});
