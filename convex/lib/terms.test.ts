/// <reference types="node" />
// Run: node --test convex/lib/terms.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { KEEP_MS, LAST_CALL } from './giveaway.ts';
import { FIRST_TEXTS } from './legalTexts.ts';
import { MEET_MIN_AGE } from './social.ts';
import { afterBounce, asParty, blocksOf, changedSections, FIRST, firstDay, longDate, NOTICE, partnerState, publishProblem, startOf, termsBlock, termsDue, termsFrom, textOf, versionDate } from './terms.ts';
import { DAY, HOUR } from './time.ts';

const v = '2027-03-01';
const old = { terms: { version: FIRST.version } };
const start = startOf(v);

test('an account is asked only when the newest version is newer than the one it agreed to', () => {
  assert.equal(termsDue({ terms: { version: '2026-12' } }, v), true);
  assert.equal(termsDue({ terms: { version: v } }, v), false);
  // Accounts from before versions were stored count as the first version.
  assert.equal(termsDue({}, FIRST.version), false);
  assert.equal(termsDue({}, v), true);
});

test('a partner has 30 days from being told, and never less than until the version starts', () => {
  const told = (at?: number) => ({ ...old, termsNotice: { version: v, at, mails: [] } });
  assert.equal(termsFrom({}), 0, 'never accepted any: now');
  assert.equal(termsFrom({ isHouse: true }), null);
  assert.equal(termsFrom(old), null, 'nothing new');
  assert.equal(termsFrom(told()), null, 'nobody there knows yet: no clock runs');
  assert.equal(termsBlock(told(), start + 900 * DAY), false);
  assert.equal(termsFrom(told(start - 40 * DAY)), start);
  assert.equal(termsFrom(told(start - 3 * DAY)), start - 3 * DAY + NOTICE, 'told late');
  assert.equal(termsFrom(told(start - 3 * DAY + 1)), startOf('2027-03-29'), 'a midnight, never less than 30 days');
  assert.equal(termsBlock(told(start - 40 * DAY), start - 1), false);
  assert.equal(termsBlock(told(start - 40 * DAY), start), true);
  assert.equal(termsFrom({ ...told(1), terms: { version: v } }), null, 'accepted');
});

test('an account: the same notice, but one without a stored version has the first', () => {
  assert.equal(termsFrom(asParty({})), null, 'signing in was the yes');
  const told = asParty({ termsNotice: { version: v, at: start - 40 * DAY, mails: [] } });
  assert.equal(termsFrom(told), start);
  assert.equal(termsBlock(told, start), true);
  assert.equal(termsBlock(asParty({ terms: { version: v }, termsNotice: told.termsNotice }), start), false);
  assert.ok(startOf(firstDay('terms', FIRST.version, start)) >= start + NOTICE);
});

test('the state in the dashboard', () => {
  const now = start - 10 * DAY;
  const told = { ...old, termsNotice: { version: v, at: now, mails: [] } };
  assert.equal(partnerState({}, v, now), 'new');
  assert.equal(partnerState(old, v, now), 'open');
  assert.equal(partnerState({ ...old, termsNotice: { version: v, mails: [], bounced: true } }, v, now), 'open');
  assert.equal(partnerState(told, v, now), 'told');
  assert.equal(partnerState(told, v, now + NOTICE), 'gate');
  assert.equal(partnerState({ terms: { version: v } }, v, now), 'yes');
  assert.equal(partnerState(told, '2027-08-01', now), 'open', 'a newer one nobody was told about');
});

test('a mail that came back stops the clock only when nothing else told them', () => {
  assert.deepEqual(afterBounce({ version: v, at: 5, how: 'mail', mails: ['a'] }, 'a'), { version: v, since: undefined, mails: [], bounced: true });
  assert.equal(afterBounce({ version: v, at: 5, how: 'mail', mails: ['a', 'b'] }, 'a').at, 5);
  assert.equal(afterBounce({ version: v, at: 5, how: 'app', mails: ['a'] }, 'a').at, 5);
});

test('every text survives the editor: blocks to text and back', () => {
  for (const blocks of Object.values(FIRST_TEXTS)) assert.deepEqual(blocksOf(textOf(blocks)), blocks);
  assert.deepEqual(blocksOf('## A\nb\n\n\nc'), [{ heading: 'A', body: ['b', 'c'] }]);
});

test('changedSections names what changed, came and went', () => {
  const a = 'Hallo\n\n## 1. Eins\n\na\n\n## 2. Zwei\n\nb';
  assert.deepEqual(changedSections(a, a), []);
  assert.deepEqual(changedSections(a, 'Hallo du\n\n## 1. Eins\n\na\n\n## 3. Drei\n\nc'), ['Einleitung', '3. Drei', '2. Zwei']);
});

test('publishProblem: the notice period, a summary in both languages, a real change', () => {
  const now = start;
  const newest = { version: FIRST.version, text: '## 1. Eins\n\na' };
  const next = { doc: 'partners' as const, version: firstDay('partners', newest.version, now), text: '## 1. Eins\n\nb', de: 'x', en: 'x' };
  assert.ok(startOf(next.version) >= now + NOTICE);
  assert.equal(publishProblem(next, newest, now), null);
  assert.equal(publishProblem({ ...next, version: '2027-03-20' }, newest, now), 'terms too soon');
  assert.equal(publishProblem({ ...next, version: '2027-13-40' }, newest, now), 'terms too soon');
  assert.equal(publishProblem({ ...next, doc: 'imprint', version: v }, newest, now), null);
  assert.equal(publishProblem({ ...next, doc: 'imprint', version: v }, { ...newest, version: v }, now), 'terms too soon', 'one version a day');
  assert.equal(publishProblem({ ...next, en: ' ' }, newest, now), 'terms no summary');
  assert.equal(publishProblem({ ...next, text: newest.text }, newest, now), 'terms unchanged');
  assert.equal(publishProblem({ ...next, text: '## 1. Eins' }, newest, now), 'terms empty section');
  assert.equal(publishProblem({ ...next, text: '## A\n\na\n\n## A\n\nb' }, newest, now), 'terms same heading');
});

test('dates', () => {
  assert.equal(versionDate('2026-12', 'de'), 'Dezember 2026');
  assert.equal(versionDate(v, 'de'), '1. März 2027');
  assert.equal(longDate(start, 'en'), '1 March 2027');
});

test('the giveaway rules say what the code does', () => {
  const rules = textOf(FIRST_TEXTS.giveaways);
  assert.ok(rules.includes(`bis ${LAST_CALL / HOUR} Stunden vor Beginn`));
  assert.ok(rules.includes(`${KEEP_MS / DAY} Tage nach dem Event`));
  assert.ok(rules.includes(`mindestens ${MEET_MIN_AGE}`));
});
