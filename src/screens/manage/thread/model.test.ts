/// <reference types="node" />
// Run: node --test src/screens/manage/thread/model.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aboutPath, byDay, dayName, mergeMessages, parseAbout, URL_RE } from './model.ts';

const TZ = 'Europe/Berlin';
// 2026-11-29 12:00 in Berlin (UTC+1).
const noon = Date.UTC(2026, 10, 29, 11, 0);
const H = 3_600_000;

test('the about param takes kind:id plus a title, and nothing malformed', () => {
  assert.deepEqual(parseAbout('event:abc123', ' Quiz '), { kind: 'event', id: 'abc123', title: 'Quiz' });
  assert.deepEqual(parseAbout(['deal:x_1'], ['Happy Hour']), { kind: 'deal', id: 'x_1', title: 'Happy Hour' });
  assert.equal(parseAbout('event:abc', '  '), undefined);
  assert.equal(parseAbout('party:abc', 'X'), undefined);
  assert.equal(parseAbout(':abc', 'X'), undefined);
  assert.equal(parseAbout('event:', 'X'), undefined);
  assert.equal(parseAbout('event:a/b', 'X'), undefined);
  assert.equal(parseAbout('event:' + 'a'.repeat(65), 'X'), undefined);
  assert.equal(parseAbout(undefined, 'X'), undefined);
  assert.equal(parseAbout('event:abc', 'x'.repeat(300))?.title.length, 200);
});

test('messages fall into calendar days in the city, across midnight', () => {
  const m = (id: string, at: number) => ({ _id: id, _creationTime: at });
  // 23:30 and 00:30 Berlin are two days, though both are the same UTC date.
  const days = byDay([m('a', noon - 36 * H), m('b', noon + 11.5 * H), m('c', noon + 12.5 * H)], TZ);
  assert.deepEqual(
    days.map((d) => [d.day, d.items.map((x) => x._id)]),
    [
      ['2026-11-28', ['a']],
      ['2026-11-29', ['b']],
      ['2026-11-30', ['c']],
    ],
  );
  assert.deepEqual(byDay([], TZ), []);
});

test('today and yesterday are named, older days are not', () => {
  assert.equal(dayName('2026-11-29', noon, TZ), 'today');
  assert.equal(dayName('2026-11-28', noon, TZ), 'yesterday');
  assert.equal(dayName('2026-11-27', noon, TZ), null);
  // Just after midnight the day before is yesterday already.
  assert.equal(dayName('2026-11-29', noon + 12.5 * H, TZ), 'yesterday');
});

test('pages merge into one list, once each, oldest first', () => {
  const m = (id: string, at: number) => ({ _id: id, _creationTime: at });
  const merged = mergeMessages([m('c', 3), m('d', 4)], [m('a', 1), m('b', 2), m('c', 3)]);
  assert.deepEqual(
    merged.map((x) => x._id),
    ['a', 'b', 'c', 'd'],
  );
});

test('an attached item opens the right form on each side', () => {
  assert.equal(aboutPath({ kind: 'event', id: 'e1' }, { admin: false, org: 'o1' }), '/manage/o1/event/e1');
  assert.equal(aboutPath({ kind: 'place', id: 'p1' }, { admin: false, org: 'o1' }), '/manage/o1/place/p1');
  assert.equal(aboutPath({ kind: 'request', id: 'r1' }, { admin: false }), '/manage/join');
  assert.equal(aboutPath({ kind: 'place', id: 'p1' }, { admin: true }), '/manage/admin/place/p1');
  assert.equal(aboutPath({ kind: 'series', id: 's1' }, { admin: true, org: 'o1' }), '/manage/o1/series/s1');
  assert.equal(aboutPath({ kind: 'deal', id: 'd1' }, { admin: true }), null);
  assert.equal(aboutPath({ kind: 'request', id: 'r1' }, { admin: true }), '/manage/admin/inbox');
});

test('runs: one person in a row, close together; system lines and mail alone', async () => {
  const { runs } = await import('./model.ts');
  const m = (at: number, from: string, author?: string, via = 'app') => ({ _creationTime: at, from, author, via });
  const MIN = 60_000;
  const items = [m(0, 'venue', 'Marie'), m(MIN, 'venue', 'Marie'), m(2 * MIN, 'admin', 'Felix'), m(3 * MIN, 'admin', 'Leon'), m(20 * MIN, 'admin', 'Leon'), m(21 * MIN, 'system'), m(22 * MIN, 'system'), m(23 * MIN, 'venue', 'Marie', 'mail'), m(24 * MIN, 'venue', 'Marie', 'mail')];
  assert.deepEqual(runs(items).map((r) => r.length), [2, 1, 1, 1, 1, 1, 1, 1]);
});

test('a link ends before the mark that ends the sentence', () => {
  const links = (text: string) => text.split(URL_RE).filter((_, i) => i % 2 === 1);
  assert.deepEqual(links('Schau auf www.mitda.de. Oder a@b.de.'), ['www.mitda.de', 'a@b.de']);
  assert.deepEqual(links('https://mitda.de/a?b=1&c=2, dann (https://mitda.de/x.html)!'), ['https://mitda.de/a?b=1&c=2', 'https://mitda.de/x.html']);
  assert.equal('Hallo www.mitda.de.'.split(URL_RE).join(''), 'Hallo www.mitda.de.');
});
