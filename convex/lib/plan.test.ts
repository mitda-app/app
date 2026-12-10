/// <reference types="node" />
// Run: node --test convex/lib/plan.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { atOn, checkName, checkToken, daysAhead, dealNews, defaultAt, isOver, isTonight, ladder, duringEvent, leading, MAX_MANAGERS, minutesUntil, newest, newManageLink, newPlanCode, newShareToken, nextUp, CODE_ALPHABET, isPlanCode, optionIds, optionOf, owns, planState, saneAt, shortOf, spendManageKey, tally, tied } from './plan.ts';

test('plan codes: 8 of the 31 characters, no look-alikes, never a share token', () => {
  assert.equal(CODE_ALPHABET.length, 31);
  assert.equal(new Set(CODE_ALPHABET).size, 31);
  assert.doesNotMatch(CODE_ALPHABET, /[0o1li]/);
  const codes = Array.from({ length: 2000 }, newPlanCode);
  for (const c of codes) assert.ok(isPlanCode(c) && [...c].every((ch) => CODE_ALPHABET.includes(ch)), c);
  assert.equal(new Set(codes).size, 2000);
  // Every character comes up: none is left out by the draw.
  assert.equal(new Set(codes.join('')).size, 31);
  for (const no of ['k3x9wq2', 'k3x9wq2mm', 'K3x9wq2m', 'k3x9wq2l', 'k3x9wq20', 'k3x9wq2o', 'k3x9wq21', 'k3x9wq2i', 'k3x9-q2m', newShareToken()]) assert.equal(isPlanCode(no), false, no);
  assert.equal(isPlanCode('k3x9wq2m'), true);
});

test('share tokens are url-safe, 22 chars and unique', () => {
  const tokens = new Set(Array.from({ length: 1000 }, newShareToken));
  assert.equal(tokens.size, 1000);
  for (const t of tokens) assert.match(t, /^[\w-]{22}$/);
});

test('names are trimmed and bounded', () => {
  assert.equal(checkName('  Lena   M. '), 'Lena M.');
  assert.throws(() => checkName('   '));
  assert.throws(() => checkName('x'.repeat(31)));
});

test('guest tokens must look like tokens', () => {
  const t = newShareToken();
  assert.equal(checkToken(t), t);
  assert.throws(() => checkToken('short'));
  assert.throws(() => checkToken('has spaces and is long enough'));
});

// --- The life of a plan ---
const H = 3_600_000;
const NOW = Date.UTC(2026, 10, 27, 17); // Fri 18:00 in Berlin
const opt = (_id: string, startsAt: number, votes: number, cancelled = false) => ({ _id, startsAt, votes, cancelled });

test('the leading option has the most votes; ties go to the earlier start; cancelled never leads', () => {
  assert.equal(leading([opt('a', NOW + 2 * H, 1), opt('b', NOW + 3 * H, 3)])?._id, 'b');
  assert.equal(leading([opt('a', NOW + 3 * H, 2), opt('b', NOW + 2 * H, 2)])?._id, 'b');
  assert.equal(leading([opt('a', NOW + 2 * H, 5, true), opt('b', NOW + 3 * H, 0)])?._id, 'b');
  assert.equal(leading([]), null);
});

test('a tie is every option with the most votes, never a cancelled one, and none before the first vote', () => {
  const ids = (o: { _id: string }[]) => o.map((x) => x._id);
  assert.deepEqual(ids(tied([opt('a', NOW, 2), opt('b', NOW + H, 2), opt('c', NOW, 1)])), ['a', 'b']);
  assert.deepEqual(ids(tied([opt('a', NOW, 3), opt('b', NOW + H, 2)])), ['a']);
  assert.deepEqual(ids(tied([opt('a', NOW, 2, true), opt('b', NOW + H, 2), opt('c', NOW, 2)])), ['b', 'c']);
  assert.deepEqual(tied([opt('a', NOW, 0), opt('b', NOW + H, 0)]), []);
});

test('a plan is voting, then fixed, then over', () => {
  const options = [opt('a', NOW + 2 * H, 1), opt('b', NOW - 7 * H, 3)];
  assert.equal(planState({ status: 'open', winnerId: null, options }, NOW), 'voting');
  assert.equal(planState({ status: 'locked', winnerId: 'a', options }, NOW), 'fixed');
  assert.equal(planState({ status: 'locked', winnerId: 'b', options }, NOW), 'over');
  // The winner's event was taken down, or every option has passed.
  assert.equal(planState({ status: 'locked', winnerId: 'gone', options }, NOW), 'over');
  assert.equal(planState({ status: 'open', winnerId: null, options }, NOW + 9 * H), 'over');
  assert.equal(planState({ status: 'open', winnerId: null, options: [] }, NOW), 'over');
});

test('next up is the earliest thing that is still ahead and not cancelled', () => {
  const things = [
    { id: 'late', startsAt: NOW + 30 * H },
    { id: 'gone', startsAt: NOW - 7 * H },
    { id: 'off', startsAt: NOW + H, cancelled: true },
    { id: 'running', startsAt: NOW - H },
    { id: 'soon', startsAt: NOW + 2 * H },
  ];
  assert.equal(nextUp(things, NOW)?.id, 'running');
  assert.equal(nextUp([], NOW), null);
  assert.equal(isOver(NOW - 6 * H, NOW), false);
});

test('tonight runs until 06:00 the next morning', () => {
  const tz = 'Europe/Berlin';
  assert.equal(isTonight(NOW + 3 * H, NOW, tz), true); // 21:00
  assert.equal(isTonight(NOW + 8 * H, NOW, tz), true); // 02:00 the same night
  assert.equal(isTonight(NOW + 13 * H, NOW, tz), false); // 07:00 tomorrow
  assert.equal(isTonight(NOW + 27 * H, NOW, tz), false); // tomorrow evening
});

test('minutes until the start never go below zero', () => {
  assert.equal(minutesUntil(NOW + 90 * 60_000, NOW), 90);
  assert.equal(minutesUntil(NOW + 30_001, NOW), 1);
  assert.equal(minutesUntil(NOW - H, NOW), 0);
});

test('a person who picks two options counts once', () => {
  const vote = (guestToken: string, eventId: string) => ({ guestToken, eventId, displayName: guestToken });
  const { people, names } = tally([vote('lena', 'a'), vote('lena', 'b'), vote('max', 'a')]);
  assert.equal(people, 2);
  assert.deepEqual(names.get('a'), ['lena', 'max']);
  assert.deepEqual(names.get('b'), ['lena']);
  assert.equal(names.get('c'), undefined);
});

test('"can not come" is an answer, not a vote for an option', () => {
  const t = tally([
    { guestToken: 'lena', eventId: 'a', displayName: 'Lena' },
    { guestToken: 'lena', eventId: 'b', displayName: 'Lena' },
    { guestToken: 'max', displayName: 'Max' },
    { guestToken: 'ida', displayName: 'Ida' },
  ]);
  assert.equal(t.people, 1);
  assert.equal(t.answered, 3);
  assert.deepEqual(t.out, ['Max', 'Ida']);
  assert.deepEqual([...t.names.keys()], ['a', 'b']);
  assert.deepEqual(tally([]), { people: 0, names: new Map(), out: [], answered: 0 });
});

// --- Places in a plan ---
test('options are events then places; a plan from before places has only events', () => {
  assert.deepEqual(optionIds({ eventIds: ['e1'], placeIds: ['p1', 'p2'] }), ['e1', 'p1', 'p2']);
  assert.deepEqual(optionIds({ eventIds: ['e1', 'e2'] }), ['e1', 'e2']);
  assert.equal(optionOf({ eventId: 'e1' }), 'e1');
  assert.equal(optionOf({ placeId: 'p1' }), 'p1');
  assert.equal(optionOf({}), undefined);
});

test('a vote for a place counts like a vote for an event', () => {
  const t = tally([
    { guestToken: 'lena', eventId: 'e1', displayName: 'Lena' },
    { guestToken: 'lena', placeId: 'p1', displayName: 'Lena' },
    { guestToken: 'max', placeId: 'p1', displayName: 'Max' },
    { guestToken: 'ida', displayName: 'Ida' },
  ]);
  assert.equal(t.people, 2);
  assert.equal(t.answered, 3);
  assert.deepEqual(t.names.get('p1'), ['Lena', 'Max']);
  assert.deepEqual(t.names.get('e1'), ['Lena']);
  assert.deepEqual(t.out, ['Ida']);
  // A place option starts at the plan's `at`: it leads, wins and is over like any other option.
  const options = [opt('e1', NOW + 3 * H, 1), opt('p1', NOW + 2 * H, 2)];
  assert.equal(leading(options)?._id, 'p1');
  assert.equal(planState({ status: 'locked', winnerId: 'p1', options }, NOW), 'fixed');
  assert.equal(planState({ status: 'locked', winnerId: 'p1', options }, NOW + 9 * H), 'over');
});

test('"Wann?" starts at 20:00 today, or the next full hour once that has passed', () => {
  const tz = 'Europe/Berlin';
  const at = (h: number, min = 0, d = 27) => Date.UTC(2026, 10, d, h - 1, min); // Berlin is UTC+1 in November
  assert.equal(defaultAt(at(18), tz), at(20));
  assert.equal(defaultAt(at(19, 59), tz), at(20));
  assert.equal(defaultAt(at(20), tz), at(21));
  assert.equal(defaultAt(at(21, 30), tz), at(22));
  assert.equal(defaultAt(at(23, 30), tz), at(0, 0, 28)); // past midnight: tomorrow's date
  assert.equal(defaultAt(at(3), tz), at(20));
});

test('a day and a time of day make the time of a plan, in the city', () => {
  const tz = 'Europe/Berlin';
  assert.equal(atOn(NOW, tz, 0, 21, 30), Date.UTC(2026, 10, 27, 20, 30));
  assert.equal(atOn(NOW, tz, 2, 19), Date.UTC(2026, 10, 29, 18));
  assert.equal(atOn(NOW, tz, 5, 20), Date.UTC(2026, 11, 2, 19)); // over the end of the month
  assert.equal(daysAhead(NOW, NOW, tz), 0);
  assert.equal(daysAhead(atOn(NOW, tz, 3, 0, 30), NOW, tz), 3);
  assert.equal(daysAhead(Date.UTC(2026, 10, 27, 23, 30), NOW, tz), 1); // 00:30 in Berlin is tomorrow
  // Summer time: 20:00 in Berlin is 18:00 UTC.
  assert.equal(atOn(Date.UTC(2026, 6, 1, 10), tz, 0, 20), Date.UTC(2026, 6, 1, 18));
});

test('the time of a plan must be ahead (or tonight) and within the 90 days a plan lives', () => {
  assert.equal(saneAt(NOW + 2 * H, NOW), true);
  assert.equal(saneAt(NOW - 2 * H, NOW), true); // already there
  assert.equal(saneAt(NOW - 7 * H, NOW), false);
  assert.equal(saneAt(NOW + 89 * 24 * H, NOW), true);
  assert.equal(saneAt(NOW + 91 * 24 * H, NOW), false);
  assert.equal(saneAt(NaN, NOW), false);
});

const TIERS = [
  { minGroupSize: 4, perk: 'Runde Shots' },
  { minGroupSize: 8, perk: 'Tisch + Pitcher' },
];

test('ladder: the best tier reached, the next one and how many are missing', () => {
  assert.deepEqual(ladder(TIERS, 0), { reached: null, next: TIERS[0], missing: 4 });
  assert.deepEqual(ladder(TIERS, 3), { reached: null, next: TIERS[0], missing: 1 });
  assert.deepEqual(ladder(TIERS, 4), { reached: TIERS[0], next: TIERS[1], missing: 4 });
  assert.deepEqual(ladder(TIERS, 8), { reached: TIERS[1], next: null, missing: 0 });
  assert.deepEqual(ladder(TIERS, 20), { reached: TIERS[1], next: null, missing: 0 });
  assert.deepEqual(ladder([], 5), { reached: null, next: null, missing: 0 });
});

test('dealNews: a tier just reached, else one short, else nothing', () => {
  const opt = (votes: number, extra = {}) => ({ _id: 'a', title: 'Kneipenquiz', votes, deal: { tiers: TIERS }, ...extra });
  assert.equal(dealNews([opt(4)], ['a']), 'Ihr seid 4 bei Kneipenquiz. Drin: Runde Shots');
  assert.equal(dealNews([opt(8)], ['a']), 'Ihr seid 8 bei Kneipenquiz. Drin: Tisch + Pitcher');
  assert.equal(dealNews([opt(7)], ['a']), 'Kneipenquiz: noch 1, dann Tisch + Pitcher');
  assert.equal(dealNews([opt(4)], ['a'], 'en'), 'You are 4 at Kneipenquiz. In: Runde Shots');
  assert.equal(dealNews([opt(7)], ['a'], 'en'), 'Kneipenquiz: 1 more, then Tisch + Pitcher');
  assert.equal(dealNews([opt(5)], ['a']), null);
  // Only what this person picked, never a cancelled option or one without a deal.
  assert.equal(dealNews([opt(4)], ['b']), null);
  assert.equal(dealNews([opt(4, { cancelled: true })], ['a']), null);
  assert.equal(dealNews([opt(4, { deal: null })], ['a']), null);
});

test('a plan about one evening is over with its last stop, not its first', () => {
  const options = [{ _id: 'a', startsAt: NOW, votes: 2 }];
  const evening = { stops: [{ at: NOW }, { at: NOW + 4 * H }] };
  assert.equal(planState({ status: 'open', winnerId: null, options }, NOW + 7 * H), 'over');
  assert.equal(planState({ status: 'open', winnerId: null, options, evening }, NOW + 7 * H), 'voting');
  assert.equal(planState({ status: 'locked', winnerId: 'a', options, evening }, NOW + 7 * H), 'fixed');
  assert.equal(planState({ status: 'open', winnerId: null, options, evening }, NOW + 11 * H), 'over');
  // Its one option taken down: nothing left to say yes to.
  assert.equal(planState({ status: 'open', winnerId: null, options: [{ ...options[0], cancelled: true }], evening }, NOW), 'over');
});

test('shortOf: how many are missing for the first tier, nothing once one is reached', () => {
  assert.deepEqual(shortOf(TIERS, 3), { size: 4, count: 1 });
  assert.deepEqual(shortOf(TIERS, 0), { size: 4, count: 4 });
  assert.equal(shortOf(TIERS, 4), null);
  assert.equal(shortOf([], 2), null);
  assert.equal(shortOf(undefined, 2), null);
});

test('the planner: the account, the device that made it, or a device that came by the manage link', () => {
  const plan = { creatorId: 'u1', creatorGuest: 'g1', managers: ['g2'] };
  assert.equal(owns(plan, { userId: 'u1' }), true);
  assert.equal(owns(plan, { userId: null, guestToken: 'g1' }), true);
  assert.equal(owns(plan, { userId: null, guestToken: 'g2' }), true);
  assert.equal(owns(plan, { userId: 'u2', guestToken: 'g3' }), false);
  assert.equal(owns({}, { userId: null, guestToken: '' }), false);
});

test('newest: in front, once, the oldest falls out', () => {
  assert.deepEqual(newest(undefined, 'a', 3), ['a']);
  assert.deepEqual(newest(['a', 'b'], 'b', 3), ['b', 'a']);
  assert.deepEqual(newest(['a', 'b', 'c', 'd', 'e'], 'f', MAX_MANAGERS), ['f', 'a', 'b', 'c', 'd']);
});

test('a manage key works once, and a new link ends the old one and the devices it let in', () => {
  const plan = { manageHashes: ['h1'], managers: ['g2'] };
  assert.equal(spendManageKey(plan, 'wrong', 'g3'), null);
  assert.equal(spendManageKey({}, 'h1', 'g3'), null);
  const spent = spendManageKey(plan, 'h1', 'g3')!;
  assert.deepEqual(spent, { manageHashes: [], managers: ['g3', 'g2'] });
  // The same key again, for another device: refused.
  assert.equal(spendManageKey(spent, 'h1', 'g4'), null);
  // Reset by the creator: nobody who came by a link stays.
  assert.deepEqual(newManageLink(spent, 'h2', 'g1'), { manageHashes: ['h2'], managers: [] });
  assert.deepEqual(newManageLink(spent, 'h2'), { manageHashes: ['h2'], managers: [] });
  // Reset by a device that came by a link itself: it stays, the others go.
  assert.deepEqual(newManageLink(spent, 'h2', 'g3'), { manageHashes: ['h2'], managers: ['g3'] });
});

test('an event stop is on at the event\'s own time', () => {
  const event = { startsAt: NOW, endsAt: NOW + 3 * H };
  assert.equal(duringEvent(NOW, event), true);
  assert.equal(duringEvent(NOW + 3 * H, event), true);
  assert.equal(duringEvent(NOW - 1, event), false);
  assert.equal(duringEvent(NOW + 4 * H, event), false);
  // No end known: two hours, as everywhere.
  assert.equal(duringEvent(NOW + 2 * H, { startsAt: NOW }), true);
  assert.equal(duringEvent(NOW + 2 * H + 1, { startsAt: NOW }), false);
});
