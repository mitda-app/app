import assert from 'node:assert/strict';
import { test } from 'node:test';

import { datesKey, foldDates, sharedOf, SHARED } from './dates.ts';

test('same source, title and place link; case and spaces do not matter', () => {
  assert.equal(datesKey('cinestar', 'p1', 'Disney Junior  Mitmach-Kino 2027 '), datesKey('cinestar', 'p1', 'disney junior mitmach-kino 2027'));
  assert.notEqual(datesKey('cinestar', 'p1', 'Quiz #12'), datesKey('cinestar', 'p1', 'Quiz #13'));
  assert.notEqual(datesKey('cinestar', 'p1', 'Quiz'), datesKey('cinestar', 'p2', 'Quiz'));
  assert.notEqual(datesKey('a', undefined, 'Quiz'), datesKey('b', undefined, 'Quiz'));
});

test('the shared fields leave times, tickets and the source page alone, and carry unset ones', () => {
  const patch = sharedOf({ title: 'X', isFree: false, priceMin: undefined } as never);
  assert.equal(patch.title, 'X');
  assert.ok('priceMin' in patch && patch.priceMin === undefined);
  for (const k of ['startsAt', 'endsAt', 'ticketUrl', 'sourceUrl', 'status', 'review', 'imageId', 'imageCopyId']) assert.ok(!(SHARED as readonly string[]).includes(k), k);
});

test('a list shows linked dates once: the next one leads, the later ones are its line', () => {
  const rows = [
    { id: 'a1', k: 'a', at: 10 },
    { id: 'x', k: undefined, at: 12 },
    { id: 'a2', k: 'a', at: 14 },
    { id: 'a3', k: 'a', at: 20 },
    { id: 'b1', k: 'b', at: 5 },
  ];
  const out = (now: number) => foldDates(rows, (r) => r.k, (r) => r.at, now).map((x) => `${x.row.id}${x.also.length ? `+${x.also.join(',')}` : ''}`);
  assert.deepEqual(out(0), ['a1+14,20', 'x', 'b1']);
  assert.deepEqual(out(11), ['x', 'a2+20', 'b1']); // the first has begun: the next one is the card
  assert.deepEqual(out(30), ['x', 'a3', 'b1']); // all begun: the last one
});
