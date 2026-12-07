/// <reference types="node" />
// Run: node --test convex/lib/perk.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { perkText } from './perk.ts';

test('perkText: a leading "1 " is a count, everything else is the venue\'s words', () => {
  assert.equal(perkText('1 Eintritt gratis'), '1× Eintritt gratis');
  assert.equal(perkText('1 große Portion Nachos aufs Haus'), '1× große Portion Nachos aufs Haus');
  assert.equal(perkText('1× Eintritt gratis'), '1× Eintritt gratis');
  assert.equal(perkText(perkText('1 Shot-Runde gratis')), '1× Shot-Runde gratis');
  assert.equal(perkText('10 % auf alles'), '10 % auf alles');
  assert.equal(perkText('2 Shots'), '2 Shots');
  assert.equal(perkText('Eine Runde Pfeffi'), 'Eine Runde Pfeffi');
});
