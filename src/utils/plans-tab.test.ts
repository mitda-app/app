/// <reference types="node" />
// Run: node --test src/utils/plans-tab.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { holdNeeds, linkToken, needOf, READY_MS } from './plans-tab.ts';

const HOUR = 3600_000;
const now = Date.UTC(2026, 11, 7, 12, 0);
// Mine, I picked, and one more person answered.
const plan = (over: Partial<Parameters<typeof needOf>[0]> = {}) => ({ mine: true, voters: 2, answered: 2, myVotes: ['a'], myOut: false, options: [{ startsAt: now + 30 * HOUR }, { startsAt: now + 100 * HOUR }], ...over });

test('ready to fix: mine, someone else answered, the earliest option within 48 hours', () => {
  assert.equal(needOf(plan(), now), 'fix');
  assert.equal(needOf(plan({ options: [{ startsAt: now + READY_MS }] }), now), 'fix');
  assert.equal(needOf(plan({ options: [{ startsAt: now + READY_MS + 1 }] }), now), 'none');
  // The day itself, also once it has begun.
  assert.equal(needOf(plan({ options: [{ startsAt: now - 2 * HOUR }] }), now), 'fix');
  // I have not answered myself: the one yes is somebody else's.
  assert.equal(needOf(plan({ voters: 1, answered: 1, myVotes: [] }), now), 'fix');
  // I can't come, a friend said yes.
  assert.equal(needOf(plan({ voters: 1, answered: 2, myVotes: [], myOut: true }), now), 'fix');
});

test('not ready: only my own answer, no yes at all, not mine, or the near option is cancelled', () => {
  assert.equal(needOf(plan({ voters: 1, answered: 1 }), now), 'none');
  assert.equal(needOf(plan({ voters: 0, answered: 1, myVotes: [], myOut: true }), now), 'none');
  // A friend can't come and nobody said yes: nothing to fix yet.
  assert.equal(needOf(plan({ voters: 0, answered: 1, myVotes: [] }), now), 'none');
  assert.equal(needOf(plan({ mine: false }), now), 'none');
  assert.equal(needOf(plan({ options: [{ startsAt: now + HOUR, cancelled: true }, { startsAt: now + 100 * HOUR }] }), now), 'none');
  assert.equal(needOf(plan({ options: [] }), now), 'none');
});

test('only someone else’s vote waits for my answer; my own runs until it is ready', () => {
  assert.equal(needOf(plan({ mine: false, myVotes: [] }), now), 'answer');
  assert.equal(needOf(plan({ mine: false, myVotes: [], myOut: true }), now), 'none');
  // Just made, nobody has answered: "Läuft", not "Du bist dran".
  assert.equal(needOf(plan({ voters: 0, answered: 0, myVotes: [] }), now), 'none');
});

test('on screen a vote keeps its group; away from the tab it is sorted again', () => {
  const held = { a: 'answer', b: 'none' } as const;
  const next = { a: 'none', b: 'fix', c: 'answer' } as const;
  // `a` was answered and stays, `b` became ready and stays, `c` is new and goes where it belongs; a deleted one is gone.
  assert.deepEqual(holdNeeds({ ...held, gone: 'fix' }, next, true), { a: 'answer', b: 'none', c: 'answer' });
  assert.deepEqual(holdNeeds(held, next, false), next);
});

const HOSTS = ['mitda.de', 'staging.example.org'];
const token = 'Ab3_dEf-9hIjKlMn0pQr5w';
const code = 'k7m2xq9h';

test('the token in a pasted vote link of ours', () => {
  assert.equal(linkToken(`https://mitda.de/v/${token}`, HOSTS), token);
  assert.equal(linkToken(`  Was machen wir? 🗳️\nhttps://mitda.de/v/${token}?x=1 `, HOSTS), token);
  assert.equal(linkToken(`https://mitda.de/v/${token}#k=secretsecretsecretsecret`, HOSTS), token);
  assert.equal(linkToken(`https://mitda.de/get?t=${token}`, HOSTS), token);
  assert.equal(linkToken(`https://mitda.de/get?x=1&t=${token}`, HOSTS), token);
  assert.equal(linkToken(`www.mitda.de/v/${token}`, HOSTS), token);
  assert.equal(linkToken(`https://staging.example.org/v/${token}`, HOSTS), token);
  assert.equal(linkToken(`mitda://v/${token}`, HOSTS), token);
  assert.equal(linkToken(token, HOSTS), token);
});

test('the short code, bare and in a link', () => {
  assert.equal(linkToken(code, HOSTS), code);
  assert.equal(linkToken(` ${code}\n`, HOSTS), code);
  assert.equal(linkToken(`Schau mal: mitda.de/v/${code}`, HOSTS), code);
  assert.equal(linkToken(`https://mitda.de/get?t=${code}`, HOSTS), code);
  // Look-alikes are not in the alphabet, and a code is lowercase.
  assert.equal(linkToken('k7m2xq0l', HOSTS), undefined);
  assert.equal(linkToken('K7M2XQ9H', HOSTS), undefined);
  assert.equal(linkToken('k7m2xq9h2', HOSTS), undefined);
});

test('not a vote link', () => {
  assert.equal(linkToken('', HOSTS), undefined);
  assert.equal(linkToken('https://mitda.de/e/k57abcdefghijklmnopqrs', HOSTS), undefined);
  assert.equal(linkToken('https://mitda.de/v/short', HOSTS), undefined);
  assert.equal(linkToken('hallo wie gehts', HOSTS), undefined);
  // A token's length and alphabet, but words.
  assert.equal(linkToken('Kneipenquiz-am-Freitag', HOSTS), undefined);
  assert.equal(linkToken('Kneipenquiz_am_Freitag_2026', HOSTS), undefined);
  // Not the share token's shape: 16 bytes end on one of four characters.
  assert.equal(linkToken('Ab3_dEf-9hIjKlMn0pQr5x', HOSTS), undefined);
});

test('a /v/ link of another site is none', () => {
  assert.equal(linkToken(`https://example.com/v/${token}`, HOSTS), undefined);
  assert.equal(linkToken(`https://evilmitda.de/v/${token}`, HOSTS), undefined);
  assert.equal(linkToken(`https://mitda.de.example.com/v/${token}`, HOSTS), undefined);
  assert.equal(linkToken(`https://example.com/?u=mitda.de/x/v/${token}`, HOSTS), undefined);
  assert.equal(linkToken(`https://mitdaXde/v/${token}`, HOSTS), undefined);
});
