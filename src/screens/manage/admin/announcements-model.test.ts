import assert from 'node:assert/strict';
import { test } from 'node:test';

import { copyOf, draftFrom, draftOf, endAt, endModeOf, endModes, fieldsOf, pageOf, startAt, startModes, TEMPLATES } from './announcements-model.ts';

const DAY = 86_400_000;
const noon = new Date(2026, 11, 13, 12, 0).getTime();

test('start: today 18:00 only while it is ahead, tomorrow 09:00', () => {
  assert.equal(new Date(startAt('tonight', noon)).getHours(), 18);
  assert.equal(new Date(startAt('tomorrow', noon)).getDate(), 14);
  assert.equal(new Date(startAt('tomorrow', noon)).getHours(), 9);
  assert.equal(startAt('now', noon), noon);
  assert.equal(startAt('date', noon, 5), 5);
  assert.deepEqual(startModes(noon), ['now', 'tonight', 'tomorrow', 'date']);
  assert.deepEqual(startModes(noon + 7 * 3_600_000), ['now', 'tomorrow', 'date']);
});

test('end: in words, and a stored end reads back as the same choice', () => {
  const to = noon + 18 * DAY;
  for (const mode of endModes(true)) {
    const at = endAt({ mode, at: noon + 40 * DAY }, noon, to);
    assert.equal(endModeOf(at, noon, to), mode);
  }
  assert.equal(endAt({ mode: 'day', at: 0 }, noon, undefined), noon + DAY);
  // No countdown: "with the countdown" cannot stand and falls back to a day.
  assert.equal(endAt({ mode: 'count', at: 0 }, noon, undefined), noon + DAY);
  assert.deepEqual(endModes(false), ['day', 'week', 'date']);
});

test('a template becomes a draft, a draft the fields of a save, and back', () => {
  const d = { ...draftFrom(TEMPLATES[0], noon, 'chemnitz', '1.50.0'), title: 'bis Silvester.', button: ' Zur Party ', url: '/e/abc', after: { title: 'Frohes Neues.', body: '', button: '', url: '' } };
  const f = fieldsOf(d, noon);
  assert.equal(f.startsAt, noon);
  assert.equal(f.endsAt, d.to + DAY);
  assert.deepEqual(f.countdown, { to: d.to, style: 'number', after: { title: 'Frohes Neues.', body: undefined, button: undefined, url: undefined } });
  assert.equal(f.button, 'Zur Party');
  assert.equal(f.minVersion, undefined);
  const back = draftOf({ ...f, citySlug: null });
  assert.equal(back.end.mode, 'day');
  assert.equal(back.citySlug, '');
  assert.deepEqual(fieldsOf(back, noon + 5), f);
  assert.equal(draftFrom(TEMPLATES[1], noon, 'chemnitz', '1.50.0').minVersion, '1.50.0');
  assert.equal(fieldsOf(draftFrom(TEMPLATES[2], noon, 'chemnitz', undefined), noon).countdown, undefined);
});

test('copyOf: starts now, keeps its lengths, asks about the push again', () => {
  const old = { title: 'bis Silvester.', audience: 'guests' as const, citySlug: 'chemnitz', art: 'clock', countdown: { to: 18 * DAY, style: 'number' as const }, startsAt: 0, endsAt: 19 * DAY, closable: true, push: true };
  const f = fieldsOf(copyOf(old, noon), noon);
  assert.deepEqual([f.startsAt, f.countdown?.to, f.endsAt, f.push], [noon, noon + 18 * DAY, noon + 19 * DAY, false]);
});

test('pageOf: a page by its path', () => {
  assert.equal(pageOf('/drop'), 'drop');
  assert.equal(pageOf('/manage/~/costs'), 'costs');
  assert.equal(pageOf('/e/abc'), undefined);
});
