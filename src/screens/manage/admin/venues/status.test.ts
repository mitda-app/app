/// <reference types="node" />
// Run: node --test src/screens/manage/admin/venues/status.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { byMove, marks, nextStep, reachOf, stuckFor } from './status.ts';

test('stuck wording steps from today to days, and says nothing once live', () => {
  assert.deepEqual(stuckFor('profile', 0), { key: 'today', count: 0 });
  assert.deepEqual(stuckFor('review', 1), { key: 'yesterday', count: 1 });
  assert.deepEqual(stuckFor('hidden', 5), { key: 'days', count: 5 });
  assert.equal(stuckFor('live', 40), null);
});

test('a contact is a mail, a phone number or neither', () => {
  assert.deepEqual(reachOf(' lena@bar.de '), { mail: 'lena@bar.de' });
  assert.deepEqual(reachOf('+49 371 / 123-45'), { tel: '+4937112345' });
  assert.deepEqual(reachOf('0371 12'), {});
  assert.deepEqual(reachOf('Instagram @bar'), {});
});

const place = (over: Partial<{ _id: string; status: string; gaps: unknown[] }> = {}) => ({ _id: 'p1', name: 'Bar', address: 'Gasse 3', status: 'published', gaps: [], ...over });
const venue = (over: Partial<Parameters<typeof nextStep>[0]> = {}) => ({ stage: 'trust' as const, places: [place()], waiting: 0, review: [], unread: 0, ...over });
const rave = { kind: 'event' as const, id: 'e1', title: 'Rave' };

test('the next step: ours before the venue, in the order of the journey', () => {
  assert.deepEqual(nextStep(venue({ places: [] })), { kind: 'place', who: 'us' });
  assert.equal(nextStep(venue({ places: [place({ status: 'hidden', gaps: [1] })], waiting: 1, review: [rave] })).kind, 'publish');
  assert.equal(nextStep(venue({ places: [place({ gaps: [1] })], unread: 2 })).kind, 'answer');
  assert.deepEqual(nextStep(venue({ places: [place(), place({ _id: 'p2', gaps: [1] })] })), { kind: 'profile', who: 'venue', place: place({ _id: 'p2', gaps: [1] }) });
  assert.deepEqual(nextStep(venue({ stage: 'first' })), { kind: 'post', who: 'venue' });
  assert.deepEqual(nextStep(venue()), { kind: 'none', who: null });
});

test('one or two entries are approved in place, unless something else waits that needs a look', () => {
  assert.deepEqual(nextStep(venue({ waiting: 1, review: [rave] })), { kind: 'review', who: 'us', approve: [rave] });
  // A name change waits too: the inbox.
  assert.deepEqual(nextStep(venue({ waiting: 2, review: [rave] })), { kind: 'review', who: 'us', approve: [] });
  assert.deepEqual(nextStep(venue({ waiting: 3, review: [rave, rave, rave] })), { kind: 'review', who: 'us', approve: [] });
});

test('the journey marks its first open step, also in the middle', () => {
  const journey = { accepted: true, profile: false, visible: true, event: true, deal: false, trusted: true };
  assert.deepEqual(marks(journey).map((m) => m.mark), ['done', 'open', 'done', 'done', 'todo', 'done']);
});

test('the list: our move first, then the venue, the order of the server inside', () => {
  const rows = [
    { n: 1, ...venue({ stage: 'live' }) },
    { n: 2, ...venue({ stage: 'profile', places: [place({ gaps: [1] })] }) },
    { n: 3, ...venue({ unread: 1 }) },
    { n: 4, ...venue({ places: [place({ status: 'hidden' })] }) },
    { n: 5, ...venue() },
  ];
  const lists = byMove(rows);
  assert.deepEqual(lists.all.map((r) => r.n), [3, 4, 2, 1, 5]);
  assert.deepEqual(lists.us.map((r) => r.n), [3, 4]);
  assert.deepEqual(lists.stuck.map((r) => r.n), [2, 5]);
});
