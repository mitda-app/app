/// <reference types="node" />
// Run: node --test convex/merge.test.ts
// Two entries that are one (merge.ts): the winner takes what only the loser knew, and keeps its own word where both have one.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';

type Row = Record<string, any>;
const fns: Row = await bundle("export { mergeEvents, mergePlaces } from './merge';");

/** The two rows after the loser was merged into the winner. */
async function merged(table: 'places' | 'events', loser: Row, winner: Row): Promise<[Row, Row]> {
  const { db, of } = world();
  const base = { cityId: 'cities_1', status: 'published', categories: ['bar'], tags: [], startsAt: 1 };
  const ids = [await db.insert(table, { ...base, name: 'L', title: 'L', ...loser }), await db.insert(table, { ...base, name: 'W', title: 'W', ...winner })];
  await fns[table === 'places' ? 'mergePlaces' : 'mergeEvents']({ db, scheduler: { runAfter: async () => null } }, ...ids);
  return of(table) as [Row, Row];
}

test('a Place takes the contact, the blocker, the age lock and the picture only the other had', async () => {
  const facts = { website: 'https://a.de', phone: '+49371', bookingUrl: 'https://a.de/book', dealBlock: { days: 7, scope: 'deal' }, ageMin: 18 };
  const picture = { imageUrl: 'https://a.de/x.jpg', imageCopyId: 'f1', imageCredit: { creator: 'A', pageUrl: 'https://a.de' } };
  const [loser, winner] = await merged('places', { ...facts, ...picture }, { phone: '+49000' });
  assert.deepEqual({ ...winner, ...facts, ...picture, phone: '+49000' }, winner);
  assert.deepEqual([loser.imageUrl, loser.imageCopyId, loser.status, loser.website], [undefined, undefined, 'hidden', facts.website]); // a file has one owner
});

test('the winner’s word stays: its picture or its no to one, its age lock, and what a person cleared', async () => {
  const image = { imageId: 'f1', imageUrl: undefined };
  assert.equal((await merged('places', image, { imageUrl: 'https://b.de/y.jpg' }))[1].imageId, undefined);
  assert.equal((await merged('places', image, { imageHidden: true }))[1].imageId, undefined);
  assert.equal((await merged('places', { ...image, picturesOff: true }, {}))[1].imageId, undefined); // refused, not only missing
  const age = async (loser: Row, winner: Row) => (({ ageMin, ageMax }) => [ageMin, ageMax])((await merged('places', loser, winner))[1]);
  assert.deepEqual(await age({ ageMin: 18 }, { ageMin: 16 }), [16, undefined]);
  assert.deepEqual(await age({ ageMin: 18 }, { ageMax: 14 }), [undefined, 14]); // both would let nobody in
  assert.deepEqual(await age({ ageMax: 27 }, { ageMin: 16 }), [16, 27]);
  assert.deepEqual(await age({ ageMin: 18 }, { origins: { age: 'admin' } }), [undefined, undefined]);
});

test('an event takes the second line, the ticket word and the upload', async () => {
  const [loser, winner] = await merged('events', { subtitle: 'Die 2010er Party', tickets: 'soldOut', imageId: 'f1' }, {});
  assert.deepEqual([winner.subtitle, winner.tickets, winner.imageId, loser.imageId], ['Die 2010er Party', 'soldOut', 'f1', undefined]);
  assert.equal((await merged('events', { subtitle: 'Die 2010er Party' }, { title: 'Good Feeling: die 2010er Party' }))[1].subtitle, undefined);
});
