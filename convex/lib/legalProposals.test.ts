/// <reference types="node" />
// Run: node --test convex/lib/legalProposals.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { apply, proposalProblem, type Proposal } from './legalProposals.ts';
import { FIRST_TEXTS } from './legalTexts.ts';
import { textOf } from './terms.ts';

// Waiting to be sent (docs/tech/LEGAL.md "Suggestions"). The live privacy text still has the "1. >" slip in it.
const waiting: Proposal[] = JSON.parse(readFileSync(new URL('../../scripts/legal-proposals.json', import.meta.url), 'utf8'));
const live = (p: Proposal) => textOf(FIRST_TEXTS[p.doc]).replace('Crew: Deine Crew sind', 'Crew: 1. > Deine Crew sind');

test('every waiting proposal can be sent, and twice is the same', () => {
  for (const p of waiting) {
    assert.equal(proposalProblem(live(p), p), null, `${p.doc}: ${p.title}`);
    const out = apply(live(p), p)!;
    assert.equal(apply(out, p), out, `${p.doc}: ${p.title} twice`);
  }
});

test('one that no longer fits, is in already, or adds a section is refused', () => {
  assert.match(proposalProblem('etwas ganz anderes', { edits: [{ from: 'Crew', to: 'Gruppe' }] })!, /does not fit/);
  assert.equal(apply('a b a', { edits: [{ from: 'a', to: 'c' }] }), null);
  assert.match(proposalProblem('c b', { edits: [{ from: 'a', to: 'c' }] })!, /in the newest text already/);
  assert.match(proposalProblem('## 1. A\n\nx', { edits: [{ from: 'x', to: 'x\n\n## 2. B\n\ny' }] })!, /section/);
});
