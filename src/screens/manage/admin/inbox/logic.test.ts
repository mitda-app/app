/// <reference types="node" />
// Run: node --test src/screens/manage/admin/inbox/logic.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bulkable, dueIn, isFound, keyAction, lacks, laneOf, marked, nextKey, originOf, shortUrl, step, swipeOf, topicOf, typing, viewCounts, viewLane, waited, without } from './logic.ts';

const MIN = 60_000;
const HOUR = 60 * MIN;

test('a decided entry leaves the list, its lane count drops, and the last real one clears it', () => {
  const list = {
    entries: [
      { key: 'review:a', lane: 'review' },
      { key: 'look:b', lane: 'look' },
    ],
    counts: { report: 0, message: 0, request: 0, review: 1, look: 1, mail: 0 },
    clear: false,
  };
  const next = without(list, (e) => e.key === 'review:a');
  assert.deepEqual(
    next.entries.map((e) => e.key),
    ['look:b'],
  );
  assert.equal(next.counts.review, 0);
  assert.equal(next.counts.look, 1);
  assert.equal(next.clear, true); // `look` never blocks "alles erledigt"
  assert.equal(without(list, () => false), list); // nothing gone: the same object, no re-render
});

test('the next entry is the one after, else the one before, else none', () => {
  assert.equal(nextKey(['a', 'b', 'c'], 'b'), 'c');
  assert.equal(nextKey(['a', 'b', 'c'], 'c'), 'b');
  assert.equal(nextKey(['a'], 'a'), undefined);
  assert.equal(nextKey(['a', 'b'], 'gone'), 'a');
});

test('J and K stop at the ends and start at the first', () => {
  assert.equal(step(['a', 'b'], undefined, 1), 'a');
  assert.equal(step(['a', 'b'], 'a', 1), 'b');
  assert.equal(step(['a', 'b'], 'b', 1), 'b');
  assert.equal(step(['a', 'b'], 'a', -1), 'a');
  assert.equal(step([], undefined, 1), undefined);
});

test('keys map to inbox actions, never with a modifier', () => {
  assert.equal(keyAction({ key: 'j' }), 'next');
  assert.equal(keyAction({ key: 'K' }), 'prev');
  assert.equal(keyAction({ key: 'a' }), 'approve');
  assert.equal(keyAction({ key: 'r' }), 'return');
  assert.equal(keyAction({ key: 'e' }), 'edit');
  assert.equal(keyAction({ key: 's' }), 'seen');
  assert.equal(keyAction({ key: '1' }), 'first');
  assert.equal(keyAction({ key: '?' }), 'help');
  assert.equal(keyAction({ key: 'a', metaKey: true }), null);
  assert.equal(keyAction({ key: 'r', ctrlKey: true }), null);
  assert.equal(keyAction({ key: 'x' }), null);
});

test('shortcuts stay off while a text field has focus', () => {
  assert.equal(typing({ tagName: 'INPUT' }), true);
  assert.equal(typing({ tagName: 'TEXTAREA' }), true);
  assert.equal(typing({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(typing({ tagName: 'DIV' }), false);
  assert.equal(typing(null), false);
});

test('waiting time steps from now to days', () => {
  const now = 1_800_000_000_000;
  assert.deepEqual(waited(now - 30_000, now), { key: 'now', count: 0 });
  assert.deepEqual(waited(now - 12 * MIN, now), { key: 'minutes', count: 12 });
  assert.deepEqual(waited(now - 5 * HOUR, now), { key: 'hours', count: 5 });
  assert.deepEqual(waited(now - 50 * HOUR, now), { key: 'days', count: 2 });
  assert.deepEqual(waited(now + MIN, now), { key: 'now', count: 0 });
});

test('due words count calendar days, not 24-hour blocks', () => {
  const now = new Date(2026, 10, 29, 22).getTime(); // 22:00
  assert.deepEqual(dueIn(new Date(2026, 10, 29, 23).getTime(), now), { key: 'today', count: 0 });
  assert.deepEqual(dueIn(new Date(2026, 10, 30, 1).getTime(), now), { key: 'tomorrow', count: 1 }); // 3 hours away, but tomorrow
  assert.deepEqual(dueIn(new Date(2026, 11, 2, 20).getTime(), now), { key: 'days', count: 3 });
  assert.equal(dueIn(new Date(2026, 11, 9, 20).getTime(), now), null);
  assert.equal(dueIn(now - HOUR, now), null);
  assert.equal(dueIn(null, now), null);
});

test('an event a source found sits in the Funde lane, and the counts follow', () => {
  const found = { lane: 'review', kind: 'event', card: { source: 'klangkeller.de' } };
  const own = { lane: 'review', kind: 'event', card: { source: 'organizer' } };
  assert.equal(laneOf(found), 'find');
  assert.equal(laneOf(own), 'review');
  assert.equal(laneOf({ lane: 'look', kind: 'event', card: { source: 'klangkeller.de' } }), 'look'); // live already: looked at, not discarded
  assert.equal(isFound({ lane: 'review', kind: 'deal', card: {} }), false);
  const counts = viewCounts({ report: 1, message: 0, request: 0, review: 5, look: 2, mail: 0 }, 3, 4, 10);
  assert.equal(counts.review, 2);
  assert.equal(counts.find, 17);
  assert.equal(counts.report, 1);
});

test('a row names what the feed would lack', () => {
  const full = { placeId: 'p', categories: ['club'], isFree: false, priceMin: 1200, image: 'https://x/y.jpg' };
  assert.deepEqual(lacks(full), []);
  assert.deepEqual(lacks({ ...full, placeId: null, image: null }), ['place', 'picture']);
  assert.deepEqual(lacks({ ...full, priceMin: null }), ['price']);
  assert.deepEqual(lacks({ ...full, priceMin: null, isFree: true, categories: [] }), ['categories']); // free needs no price
});

test('an entry is under the thing it is about', () => {
  const of = (lane: string, kind: string, card: object = {}) => topicOf({ lane, kind, card });
  assert.deepEqual([of('review', 'event'), of('look', 'series'), of('find', 'category')], ['event', 'event', 'event']);
  assert.deepEqual([of('review', 'placeChange'), of('look', 'page'), of('find', 'foundPlace')], ['place', 'place', 'place']);
  assert.deepEqual([of('find', 'ask', { kind: 'place' }), of('find', 'ask', { kind: 'event' }), of('review', 'awareness', { kind: 'place' })], ['place', 'event', 'place']);
  assert.deepEqual([of('review', 'moderation', { of: 'series' }), of('review', 'moderation', { of: 'deal' }), of('review', 'moderation', { of: 'place' })], ['event', 'deal', 'place']);
  assert.deepEqual([of('request', 'claim'), of('report', 'dispute'), of('mail', 'mail'), of('find', 'repair')], ['request', 'report', 'mail', 'source']);
});

test('the address names a topic or a lane, anything else is all of them', () => {
  assert.equal(viewLane('event'), 'event');
  assert.equal(viewLane('find'), 'find');
  assert.equal(viewLane('complete'), 'complete');
  assert.equal(viewLane('nope'), 'all');
  assert.equal(viewLane(undefined), 'all');
});

test('a swipe is the main decision only where it needs no second look', () => {
  const event = { placeId: 'p', categories: ['club'], isFree: true, priceMin: null, image: 'i', source: 'organizer' };
  assert.equal(swipeOf({ lane: 'review', kind: 'event', card: event }), 'approve');
  assert.equal(swipeOf({ lane: 'review', kind: 'event', card: { ...event, image: null } }), null); // gaps: the tile names them
  assert.equal(swipeOf({ lane: 'review', kind: 'event', card: { ...event, dates: [{}, {}] } }), null); // several dates: the card says which go
  assert.equal(swipeOf({ lane: 'review', kind: 'event', card: { ...event, dates: [{}] } }), 'approve');
  assert.equal(swipeOf({ lane: 'review', kind: 'event', card: { ...event, gate: { doubt: 'course' } } }), null); // the gate doubts it: its card says why
  assert.equal(swipeOf({ lane: 'review', kind: 'event', card: { ...event, gate: { doubt: null } } }), 'approve');
  assert.equal(swipeOf({ lane: 'review', kind: 'event', card: { ...event, look: { kinds: ['insult'] } } }), null); // flagged: as with a doubt
  assert.equal(swipeOf({ lane: 'review', kind: 'deal', card: { look: null } }), 'approve');
  assert.equal(swipeOf({ lane: 'review', kind: 'moderation', card: { look: { kinds: ['children'] } } }), null);
  assert.equal(swipeOf({ lane: 'find', kind: 'category', card: {} }), null);
  assert.equal(swipeOf({ lane: 'look', kind: 'event', card: { ...event, image: null } }), 'seen');
  assert.equal(swipeOf({ lane: 'look', kind: 'place', card: {} }), 'seen');
  assert.equal(swipeOf({ lane: 'review', kind: 'awareness', card: {} }), 'awareness');
  assert.equal(swipeOf({ lane: 'review', kind: 'placeChange', card: {} }), 'approve');
  assert.equal(swipeOf({ lane: 'find', kind: 'foundPlace', card: {} }), 'check');
  assert.equal(swipeOf({ lane: 'find', kind: 'ask', card: {} }), null);
  assert.equal(swipeOf({ lane: 'request', kind: 'join', card: {} }), null);
  assert.equal(swipeOf({ lane: 'report', kind: 'report', card: {} }), null);
});

test('where an entry comes from: a Place, us by hand, a form, or the source that was read', () => {
  const event = (source: string) => originOf({ lane: 'review', kind: 'event', card: { source } });
  assert.deepEqual(event('organizer'), { key: 'venue' });
  assert.deepEqual(event('manual'), { key: 'manual' });
  assert.deepEqual(event('Weltecho'), { key: 'found', source: 'Weltecho' });
  assert.deepEqual(originOf({ lane: 'review', kind: 'deal', card: {} }), { key: 'venue' });
  assert.deepEqual(originOf({ lane: 'request', kind: 'join', card: {} }), { key: 'form' });
  const ask = (source: object | null) => originOf({ lane: 'find', kind: 'ask', card: { source } });
  assert.deepEqual(ask({ name: 'Google Maps', kind: 'maps' }), { key: 'maps' });
  assert.deepEqual(ask({ name: 'OSM Chemnitz', kind: 'osm' }), { key: 'osm' });
  assert.deepEqual(ask({ name: 'Weltecho', kind: 'web' }), { key: 'found', source: 'Weltecho' });
  assert.deepEqual(ask(null), { key: 'ours' });
  assert.deepEqual(originOf({ lane: 'find', kind: 'foundPlace', card: {} }), { key: 'osm' });
  assert.equal(originOf({ lane: 'report', kind: 'report', card: {} }), null);
});

test('shortUrl: an address in a line, beside another of its site only what differs', () => {
  assert.equal(shortUrl('https://www.haus.de/programm/'), 'haus.de/programm');
  assert.equal(shortUrl('https://haus.de/veranstaltungen?m=1', 'http://www.haus.de/programm'), '…/veranstaltungen?m=1');
  assert.equal(shortUrl('https://haus.de/', 'https://haus.de/alt'), '…/');
  assert.equal(shortUrl('https://neu.de/events', 'https://haus.de/alt'), 'neu.de/events');
});

test('marked: the text in pieces, whole again when joined', () => {
  const text = 'Ruf 0151 (0000) an, 0151 (0000)!';
  const pieces = marked(text, ['0151 (0000)', '0151']);
  assert.deepEqual(pieces.filter((p) => p.mark).map((p) => p.text), ['0151 (0000)', '0151 (0000)']);
  assert.equal(pieces.map((p) => p.text).join(''), text);
  assert.deepEqual(marked('nichts', ['weg']), [{ text: 'nichts', mark: false }]);
});

test('several at once: what a swipe approves, but never a Place’s new name or address', () => {
  const card = { placeId: 'p', categories: ['quiz'], isFree: true, priceMin: null, image: 'x' };
  assert.equal(bulkable({ lane: 'review', kind: 'event', card }), true);
  assert.equal(bulkable({ lane: 'review', kind: 'event', card: { ...card, look: { kinds: ['hate'] } } }), false);
  assert.equal(bulkable({ lane: 'review', kind: 'placeChange', card: {} }), false);
  assert.equal(bulkable({ lane: 'look', kind: 'event', card }), false);
});
