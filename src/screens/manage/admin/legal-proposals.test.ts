// Run: node --test src/screens/manage/admin/legal-proposals.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST_TEXTS } from '../../../../convex/lib/legalTexts.ts';
import { blocksOf, publishProblem, textOf, FIRST } from '../../../../convex/lib/terms.ts';
import { apply, PROPOSALS } from './legal-proposals.ts';

const slip = (text: string) => text.replace('Crew: Deine Crew sind', 'Crew: 1. > Deine Crew sind');

test('every proposal fits its text, once, and leaves it fit to publish', () => {
  for (const p of PROPOSALS) {
    const text = slip(textOf(FIRST_TEXTS[p.doc]));
    const out = apply(text, p);
    assert.ok(out && out !== text, `${p.doc}: ${p.title}`);
    assert.equal(apply(out, p), out, `${p.doc}: ${p.title} twice`);
    assert.equal(blocksOf(out).length, blocksOf(text).length); // no section more: other paragraphs name them by number
    assert.equal(publishProblem({ doc: p.doc, version: '2027-03-01', text: out, de: 'x', en: 'x' }, { ...FIRST, text }, Date.UTC(2026, 11, 25)), null);
  }
});

test('all of a text together, in any order', () => {
  const privacy = PROPOSALS.filter((p) => p.doc === 'privacy');
  const all = (list: typeof privacy) => list.reduce<string | null>((text, p) => text && apply(text, p), slip(textOf(FIRST_TEXTS.privacy)));
  assert.ok(all(privacy));
  assert.equal(all(privacy), all([...privacy].reverse()));
});

test('a text that says it differently by now is left alone', () => {
  assert.equal(apply('etwas ganz anderes', PROPOSALS[1]), null);
  assert.equal(apply('a b a', { edits: [['a', 'c']] }), null);
  assert.equal(apply('c b', { edits: [['a', 'c']] }), 'c b');
});
