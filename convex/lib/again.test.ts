/// <reference types="node" />
// Run: node --test convex/lib/again.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { again, placeAt, similar, type Candidate, type Liked } from './again.ts';

const TZ = 'Europe/Berlin';
const at = (iso: string) => Date.parse(iso);
// Saturday morning after the pub quiz of Friday 27 Nov 2026, 20:00 (winter: UTC+1).
const now = at('2026-11-28T09:00:00Z');
const viewer = { now, tz: TZ };
const quiz: Liked = { kind: 'event', eventId: 'quiz1', placeId: 'bar', seriesId: 'quiz', category: 'quiz', at: at('2026-11-27T19:00:00Z') };
const event = (_id: string, iso: string, more: Partial<Candidate> = {}): Candidate => ({ _id, title: _id, startsAt: at(iso), status: 'published', categories: ['quiz'], tier: 'normal', proof: null, ...more });
// Open every evening 18:00–01:00.
const evenings = { week: [1, 2, 3, 4, 5, 6, 7].map(() => [{ from: 18 * 60, to: 60 }]) };
const ids = (liked: Liked, events: Candidate[], ...rest: [place?: Parameters<typeof again>[2], v?: Parameters<typeof again>[3]]) =>
  again(liked, events, rest[0] ?? null, rest[1] ?? viewer).map((o) => o.id);

test('a series leads with its next date that is on, and comes once', () => {
  const events = [
    event('quiz2', '2026-12-04T19:00:00Z', { seriesId: 'quiz', status: 'cancelled' }),
    event('quiz4', '2026-12-18T19:00:00Z', { seriesId: 'quiz', placeId: 'bar' }),
    event('quiz3', '2026-12-11T19:00:00Z', { seriesId: 'quiz', placeId: 'bar' }),
    event('other', '2026-12-04T19:30:00Z'),
  ];
  assert.deepEqual(ids(quiz, events), ['quiz3', 'other']);
  // The lead may be further off than two weeks; what fills up may not.
  assert.deepEqual(ids(quiz, [event('quiz9', '2027-01-08T19:00:00Z', { seriesId: 'quiz' }), event('other', '2026-12-04T19:30:00Z'), event('late', '2026-12-18T19:00:00Z')]), ['quiz9', 'other']);
});

test('without a later date, something at the same place that shares the main category leads', () => {
  const single: Liked = { ...quiz, seriesId: undefined };
  const events = [
    event('best', '2026-12-04T19:00:00Z', { tier: 'highlight' }),
    event('karaoke', '2026-12-02T10:00:00Z', { placeId: 'bar', categories: ['music', 'quiz'] }), // a Wednesday noon: the place is what ties it
    event('reading', '2026-12-01T19:00:00Z', { placeId: 'bar', categories: ['culture'] }),
  ];
  assert.deepEqual(ids(single, events), ['karaoke', 'best']);
});

test('a place is offered itself, on the same weekday next week at 20:00', () => {
  const bar: Liked = { kind: 'place', placeId: 'bar', category: 'bar', at: at('2026-11-27T19:00:00Z') };
  const place = { _id: 'bar', name: 'Bar X', status: 'published', hours: evenings };
  const events = [event('tasting', '2026-12-05T19:00:00Z', { categories: ['bar'] }), event('quiz', '2026-12-04T19:00:00Z')];
  assert.deepEqual(again(bar, events, place, viewer), [
    { kind: 'place', id: 'bar', title: 'Bar X', startsAt: at('2026-12-04T19:00:00Z') },
    { kind: 'event', id: 'tasting', title: 'tasting', startsAt: at('2026-12-05T19:00:00Z') },
  ]);
  // Taken down: what is left is one event, and one option is no plan.
  assert.deepEqual(ids(bar, events, { ...place, status: 'hidden' }), []);
});

test('a place closed at that time moves to the next evening it is open, within a week', () => {
  const friday = at('2026-11-27T19:00:00Z');
  const evening = [{ from: 18 * 60, to: 60 }];
  const week = (open: number[]) => ({ week: [1, 2, 3, 4, 5, 6, 7].map((day) => (open.includes(day) ? evening : [])) });
  assert.equal(placeAt(friday, undefined, now, TZ), null); // unknown hours count as closed
  assert.equal(placeAt(friday, week([5]), now, TZ), at('2026-12-04T19:00:00Z'));
  assert.equal(placeAt(friday, week([2]), now, TZ), at('2026-12-08T19:00:00Z')); // Tuesdays only
  assert.equal(placeAt(friday, week([]), now, TZ), null);
  assert.equal(placeAt(friday, { ...week([5]), exceptions: [{ date: '2026-12-04', ranges: [] }] }, now, TZ), at('2026-12-11T19:00:00Z'));
  // Asked a week late: that evening has begun, so the next one.
  assert.equal(placeAt(friday, evenings, at('2026-12-04T20:00:00Z'), TZ), at('2026-12-05T19:00:00Z'));
  // The wall clock stays at 20:00 across the clock change (29 March 2026).
  assert.equal(placeAt(at('2026-03-27T19:00:00Z'), evenings, at('2026-03-28T09:00:00Z'), TZ), at('2026-04-03T18:00:00Z'));
});

test('the rest is the same main category on a similar night, best first, never "listed"', () => {
  const single: Liked = { ...quiz, seriesId: undefined, placeId: undefined };
  const events = [
    event('plain', '2026-12-04T19:00:00Z'),
    event('hyped', '2026-12-05T20:00:00Z', { proof: 'angesagt' }),
    event('top', '2026-12-11T18:00:00Z', { tier: 'highlight' }),
    event('listed', '2026-12-04T19:00:00Z', { tier: 'listed' }),
    event('weeknight', '2026-12-02T19:00:00Z'),
    event('afternoon', '2026-12-04T13:00:00Z'),
    event('second', '2026-12-04T19:00:00Z', { categories: ['music', 'quiz'] }),
    event('far', '2026-12-18T19:00:00Z', { tier: 'highlight' }),
  ];
  assert.deepEqual(ids(single, events), ['top', 'hyped', 'plain']);
  assert.equal(similar(at('2026-11-27T19:00:00Z'), at('2026-12-05T23:30:00Z'), TZ), false);
  // 00:30 on Sunday is Saturday night.
  assert.equal(similar(at('2026-11-27T22:00:00Z'), at('2026-12-05T23:30:00Z'), TZ), true);
});

test('nothing that is over, cancelled, hidden or outside the legal age; fewer than two is no offer', () => {
  const single: Liked = { ...quiz, seriesId: undefined, placeId: undefined };
  const events = [
    event('open', '2026-12-04T19:00:00Z'),
    event('adults', '2026-12-05T19:00:00Z', { ageMin: 18 }),
    event('teens', '2026-12-05T19:00:00Z', { ageMax: 17 }),
    event('hidden', '2026-12-04T19:00:00Z', { status: 'hidden' }),
    event('over', '2026-11-27T19:00:00Z'),
    event('quiz1', '2026-12-04T19:00:00Z'), // the liked event itself, moved: still not "again"
  ];
  assert.deepEqual(ids(single, events), ['open', 'adults', 'teens']); // unknown age fits everything
  assert.deepEqual(ids(single, events, null, { ...viewer, age: 16 }), ['open', 'teens']);
  assert.deepEqual(ids(single, events, null, { ...viewer, age: 30 }), ['open', 'adults']);
  assert.deepEqual(ids(single, [events[0], events[3], events[4]]), []);
  assert.deepEqual(ids({ ...single, category: undefined }, events), []);
});
