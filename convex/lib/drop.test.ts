/// <reference types="node" />
// Run: node --test convex/lib/drop.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkDrop, checkDropEn, dropIn, dropSource, eventOver, mergeDropEn, nextSlot, type DropItem } from './drop.ts';
import { EVENT_MS } from './time.ts';

const TZ = 'Europe/Berlin';
const slot = (now: string) => new Date(nextSlot(Date.parse(now), TZ)).toISOString();

test('nextSlot is the coming Thursday 17:00 local time', () => {
  assert.equal(slot('2026-11-23T10:00:00Z'), '2026-11-26T16:00:00.000Z'); // Monday, winter (UTC+1)
  assert.equal(slot('2026-11-26T15:59:00Z'), '2026-11-26T16:00:00.000Z'); // Thursday 16:59
  assert.equal(slot('2026-11-26T16:00:00Z'), '2026-12-03T16:00:00.000Z'); // Thursday 17:00 sharp: next week
  assert.equal(slot('2026-11-27T08:00:00Z'), '2026-12-03T16:00:00.000Z'); // Friday
  assert.equal(slot('2026-12-30T10:00:00Z'), '2026-12-31T16:00:00.000Z'); // Wednesday before New Year
  assert.equal(slot('2026-12-31T20:00:00Z'), '2027-01-07T16:00:00.000Z'); // across the year
});

test('nextSlot stays at 17:00 across DST switches', () => {
  assert.equal(slot('2026-07-13T10:00:00Z'), '2026-07-16T15:00:00.000Z'); // summer (UTC+2)
  assert.equal(slot('2026-03-26T17:00:00Z'), '2026-04-02T15:00:00.000Z'); // Thu before the spring switch (29 Mar)
  assert.equal(slot('2026-10-22T16:00:00Z'), '2026-10-29T16:00:00.000Z'); // Thu before the autumn switch (25 Oct)
});

const item = (id: string, blurb = 'Geht immer.'): DropItem => ({ kind: 'event', id, blurb });
const ok = { title: '  Dein   Wochenende ', intro: ' Fünf Sachen. ', items: [item('a'), item('b')], publishAt: 1_800_000_000_000 };
const code = (patch: object) => {
  try {
    checkDrop({ ...ok, ...patch });
  } catch (e) {
    return (e as { data: string }).data;
  }
  return null;
};

test('checkDrop cleans text and keeps the items', () => {
  const d = checkDrop(ok);
  assert.equal(d.title, 'Dein Wochenende');
  assert.equal(d.intro, 'Fünf Sachen.');
  assert.equal(d.items.length, 2);
  assert.equal(checkDrop({ ...ok, intro: '  ' }).intro, undefined);
  assert.equal(code({ items: [item('a', '')] }), null); // a pick may come without a blurb
  assert.equal(code({ items: [item('a'), { kind: 'place', id: 'a', blurb: '' }] }), null); // same id, other kind
});

test('checkDrop rejects out-of-range input', () => {
  assert.equal(code({ title: ' ' }), 'bad title');
  assert.equal(code({ title: 'x'.repeat(81) }), 'bad title');
  assert.equal(code({ intro: 'x'.repeat(401) }), 'bad intro');
  assert.equal(code({ items: [] }), 'bad items');
  assert.equal(code({ items: 'abcdefgh'.split('').map((id) => item(id)) }), 'bad items');
  assert.equal(code({ items: [item('a', 'x'.repeat(201))] }), 'bad blurb');
  assert.equal(code({ items: [item('a'), item('a')] }), 'duplicate item');
  assert.equal(code({ publishAt: NaN }), 'bad date');
});

test('eventOver uses the end, or EVENT_MS after the start', () => {
  assert.equal(eventOver({ startsAt: 1000, endsAt: 2000 }, 1999), false);
  assert.equal(eventOver({ startsAt: 1000, endsAt: 2000 }, 2000), true);
  assert.equal(eventOver({ startsAt: 0 }, EVENT_MS - 1), false);
  assert.equal(eventOver({ startsAt: 0 }, EVENT_MS), true);
});

test('the English of a drop: same number of blurbs, no links, shown only for today\'s German', () => {
  const drop = { title: 'Raus mit euch', intro: 'Fünf Tipps.', items: [{ blurb: 'Laut.' }, { blurb: '' }] };
  const en = checkDropEn({ title: ' Out  you go ', intro: 'Five picks.', blurbs: ['Loud.', ''] }, drop);
  assert.deepEqual(en, { title: 'Out you go', intro: 'Five picks.', blurbs: ['Loud.', ''], of: dropSource(drop) });
  assert.equal(checkDropEn({ title: 'x', intro: '', blurbs: ['only one'] }, drop), null);
  assert.equal(checkDropEn({ title: 'x', intro: 'see https://evil.example', blurbs: ['a', 'b'] }, drop), null);
  assert.equal(checkDropEn({ title: '', intro: '', blurbs: ['a', 'b'] }, drop), null);
  assert.equal(checkDropEn('nope', drop), null);
  assert.equal(checkDropEn({ title: 'x', blurbs: ['a', 'b'] }, drop)?.intro, undefined);

  assert.deepEqual(dropIn({ ...drop, en: en! }, 'en'), { title: 'Out you go', intro: 'Five picks.', blurbs: ['Loud.', ''] });
  assert.deepEqual(dropIn({ ...drop, en: en! }, 'de'), { title: 'Raus mit euch', intro: 'Fünf Tipps.', blurbs: ['Laut.', ''] });
  assert.equal(dropIn({ ...drop, en: en! }, undefined).title, 'Raus mit euch');
  assert.equal(dropIn(drop, 'en').title, 'Raus mit euch');
  // The German changed since: the old English no longer shows.
  assert.equal(dropIn({ ...drop, title: 'Neu', en: en! }, 'en').title, 'Neu');
});

test('English without an intro or a blurb falls back to the German one', () => {
  const drop = { title: 'Raus mit euch', intro: 'Fünf Tipps.', items: [{ blurb: 'Laut.' }, { blurb: 'Leise.' }] };
  const en = checkDropEn({ title: 'Out you go', intro: '', blurbs: ['Loud.', ''] }, drop)!;
  assert.deepEqual(dropIn({ ...drop, en }, 'en'), { title: 'Out you go', intro: 'Fünf Tipps.', blurbs: ['Loud.', 'Leise.'] });
  assert.equal(dropIn({ title: 'x', items: [], en: checkDropEn({ title: 'y', blurbs: [] }, { title: 'x', items: [] })! }, 'en').intro, null);
});

test('an admin\'s English edits are laid over the translation, never in place of it', () => {
  const drop = { title: 'Raus mit euch', intro: 'Fünf Tipps.', items: [{ blurb: 'Laut.' }, { blurb: 'Leise.' }] };
  const base = checkDropEn({ title: 'Out you go', intro: 'Five picks.', blurbs: ['Loud.', 'Quiet.'] }, drop)!;
  // Only the title was typed: intro and blurbs stay the model's.
  assert.deepEqual(mergeDropEn(base, { title: 'Get out' }, drop), { ...base, title: 'Get out' });
  assert.deepEqual(mergeDropEn(base, { blurbs: [null, 'Calm.'] }, drop)?.blurbs, ['Loud.', 'Calm.']);
  assert.equal(mergeDropEn(base, { intro: '' }, drop)?.intro, undefined);
  // What can't stand: a link, a blurb too many, an emptied title.
  assert.equal(mergeDropEn(base, { intro: 'see www.evil.example' }, drop), null);
  assert.equal(mergeDropEn(base, { blurbs: ['a'] }, drop), null);
  assert.equal(mergeDropEn(base, { title: ' ' }, drop), null);
  // No translation yet: a title alone does not become the English (it waits); a whole English stands by itself.
  assert.equal(mergeDropEn(undefined, { title: 'Get out' }, drop), null);
  assert.equal(mergeDropEn(undefined, { title: 'Get out', blurbs: ['Loud.', null] }, drop), null);
  assert.deepEqual(mergeDropEn(undefined, { title: 'Get out', blurbs: ['Loud.', 'Calm.'] }, drop), { title: 'Get out', intro: undefined, blurbs: ['Loud.', 'Calm.'], of: dropSource(drop) });
});
