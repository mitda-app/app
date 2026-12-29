/// <reference types="node" />
// Run: node --test src/screens/feed/rows.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Ranked } from '../../../convex/lib/rank.ts';
import type { FeedItem, FeedPlace } from './event-card';
import { feedRows, fold, type Row } from './rows.ts';

type Input = Parameters<typeof feedRows>[0];

// Monday 21.12.2026 in Berlin (UTC+1): hh:mm local as ms.
const at = (h: number, m = 0) => Date.UTC(2026, 11, 21, h - 1, m);
const deal = { ageMin: null, alcoholFree: null, firstTier: { size: 4, perk: 'Runde' } };
const event = (_id: string, h: number, more: object = {}) =>
  ({ _id, title: _id, startsAt: at(h), endsAt: null, runsUntil: null, longUntil: null, categories: [`cat-${_id}`], tier: 'normal', isFree: false, deal: null, place: { _id: `at-${_id}` }, ...more }) as unknown as FeedItem;
/** Open from 18:00 to 02:00 every day unless it says otherwise; hours in minutes. */
const place = (_id: string, more: object = {}, [from, to] = [1080, 120]) =>
  ({ _id, name: _id, categories: ['bar'], tier: 'normal', setting: 'indoor', deal: null, hours: { week: Array.from({ length: 7 }, () => [{ from, to }]) }, ...more }) as unknown as FeedPlace;
const scores = (of: Record<string, number>, reason?: Ranked['reason']) => new Map(Object.entries(of).map(([id, score]) => [id, { score, reason, pick: score >= 1.2, factors: {} } as unknown as Ranked]));

const base: Input = {
  range: 'tonight', now: at(19), tz: 'Europe/Berlin', kind: 'all', dealsOnly: false, freeOnly: false,
  events: [], places: [], next: undefined, later: undefined, guides: undefined, links: undefined, open: undefined, films: 0,
  hasDrop: false, showNews: false, askAge: false, desk: false, age: 25, knowsTaste: false, scores: new Map(), less: undefined,
  placesTitle: 'Places', timelineTitle: 'Tonight', groupOf: (ms) => (ms < at(21) ? 'evening' : 'night'),
};
const some = <T,>(...x: object[]) => x as unknown as T;
/** The page as words: each row's type with what is on it. */
const page = (input: Partial<Input>, rows: (r: Row[]) => Row[] = (r) => r) =>
  rows(feedRows({ ...base, ...input })).map((r) => {
    const items = 'items' in r ? (r.items as { _id?: string; item?: { _id: string } }[]).map((x) => x.item?._id ?? x._id) : 'item' in r ? [r.item?._id] : 'title' in r ? [r.title] : [];
    return [r.type, ...items].join(' ');
  });

const evening = [event('quiz', 19), event('gig', 20, { deal }), event('party', 22, { deal, isFree: true }), event('jam', 22, { isFree: true }), event('talk', 23, { isFree: true })];
const picked = scores({ quiz: 3, gig: 2, jam: 1.5 });

test('a full day: lead, picks, rails, surprise, links, the day by time, what is beyond it, the places', () => {
  const input = {
    events: evening, places: [place('bar', { deal }), place('pub')], scores: picked, films: 3, showNews: true,
    later: [event('ball', 20), event('fair', 21)], guides: some<Input['guides']>({ _id: 'list' }), links: some<Input['links']>({ _id: 'press' }), open: some<Input['open']>({ _id: 'dinner' }),
  };
  const day = ['header Tonight', 'group evening', 'row quiz', 'row gig', 'group night', 'row party', 'row jam', 'row talk'];
  // "Kostenlos heute" is short (jam is a pick already), so it is not there.
  const end = ['open dinner', 'gather', 'guides list', 'later ball fair', 'places pub'];
  assert.deepEqual(page(input), ['news', 'context', 'lead quiz', 'picks gig jam', 'deals bar party', 'kino', 'surprise', 'links press', ...day, ...end]);
  // The Drop takes the lead, and the top pick goes to the rail.
  assert.deepEqual(page({ ...input, hasDrop: true }).slice(0, 4), ['news', 'context', 'lead ', 'picks quiz gig jam']);
  // The desk: no poster, and the day's rows are one card per group.
  const desk = page({ ...input, desk: true }, fold);
  assert.deepEqual(desk.slice(0, 3), ['news', 'context', 'picks quiz gig jam']);
  assert.deepEqual(desk.filter((x) => x.startsWith('set')), ['set quiz gig', 'set party jam talk']);
});

test('a full day without picks: "Kostenlos heute" shows, the age question stands on its own', () => {
  assert.deepEqual(page({ events: evening, askAge: true }).slice(0, 6), ['context', 'lead quiz', 'age', 'deals gig party', 'surprise', 'header Tonight']);
  assert.deepEqual(page({ events: evening.map((x) => ({ ...x, deal: null })) }).slice(0, 4), ['context', 'lead quiz', 'free party jam talk', 'surprise']);
});

test('a quiet day: the note, films, what is beyond it, deals first among the places, tomorrow, age, surprise, links', () => {
  const input = {
    places: [place('shut', {}, [600, 720]), place('bar', { deal }), place('pub'), place('club', { deal }, [1320, 300])],
    next: [event('brunch', 34)], later: [event('ball', 20), event('fair', 21)], films: 2, askAge: true,
    guides: some<Input['guides']>({ _id: 'list' }), links: some<Input['links']>({ _id: 'press' }),
  };
  const rows = page(input);
  assert.deepEqual(rows, ['context', 'note', 'kino', 'later ball fair', 'guides list', 'deals bar club', 'header Places', 'row pub', 'row shut', 'soon brunch', 'age', 'surprise', 'links press']);
  // One evening of "Alle Places" is ten rows, then the way to all of them.
  const many = page({ places: Array.from({ length: 14 }, (_, i) => place(`p${i}`)) });
  assert.equal(many.filter((x) => x.startsWith('row')).length, 10);
  assert.equal(many.at(-2), 'more');
});

test('late at night with nothing open: tomorrow comes up, no place is offered as open', () => {
  const rows = page({ now: at(27), places: [place('cafe', {}, [600, 1080])], next: [event('brunch', 34)] });
  assert.deepEqual(rows, ['context', 'note', 'soon brunch', 'more', 'surprise']);
});

test('a rain day: the places carry the title they are given, open ones first, then by score', () => {
  const input = { places: [place('park', { setting: 'outdoor' }), place('museum'), place('cafe'), place('late', {}, [1320, 300])], scores: scores({ park: 0.9, museum: 1, cafe: 1.1 }), placesTitle: 'Rain plan' };
  assert.deepEqual(page(input), ['context', 'note', 'header Rain plan', 'row cafe', 'row museum', 'row park', 'row late', 'surprise']);
  // A muted Place goes down.
  assert.deepEqual(page({ ...input, less: { categories: [], places: ['cafe'], series: [] } }).slice(3, 6), ['row museum', 'row park', 'row cafe']);
});

test('a filtered list: with a deal, free, only places, nothing found', () => {
  // "Mit Deal": every card has one, so no rail repeats the list, and no films.
  assert.deepEqual(page({ events: evening.slice(1, 3), places: [place('bar', { deal })], dealsOnly: true, films: 3 }), ['context', 'lead gig', 'surprise', 'header Tonight', 'group evening', 'row gig', 'group night', 'row party', 'gather', 'places bar']);
  assert.deepEqual(page({ events: evening.slice(2), freeOnly: true, films: 3 }).slice(0, 3), ['context', 'lead party', 'surprise']);
  assert.deepEqual(page({ kind: 'places', events: undefined, places: [place('bar', { deal }), place('pub', { deal })], films: 3 }), ['context', 'surprise', 'header Places', 'row bar', 'row pub']);
  assert.deepEqual(page({}), ['empty']);
  assert.deepEqual(page({ hasDrop: true }), ['lead ', 'empty']);
});

test('a long run is a row of its day, and on the "Bald" rail only in its last two weeks', () => {
  const run = (id: string, days: number) => event(id, 10, { endsAt: at(18), longUntil: at(18 + days * 24) });
  assert.deepEqual(page({ events: [run('art', 60)] }).slice(0, 2), ['context', 'surprise']);
  assert.deepEqual(page({ events: evening, later: [run('ending', 5), event('ball', 20), run('art', 60)] }).filter((x) => x.startsWith('later')), ['later ending ball']);
});
