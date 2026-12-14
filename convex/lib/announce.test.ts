import assert from 'node:assert/strict';
import { test } from 'node:test';

import { byRank, checkAnnouncement, checkEn, fitsVersion, inLang, isLink, isLive, leftOf, leftWords, pushCopy, sourceOf, textsAt, type Input } from './announce.ts';
import { DAY, HOUR, MIN } from './time.ts';

const base: Input = { audience: 'guests', art: 'clock', title: ' bis  Silvester. ', startsAt: 0, endsAt: 30 * DAY, closable: true, push: false };

test('leftOf: days, hours from two days out, the clock in the last hour, then now', () => {
  assert.deepEqual(leftOf(18 * DAY + 3 * HOUR, 0), { unit: 'days', n: 18 });
  assert.deepEqual(leftOf(2 * DAY, 0), { unit: 'days', n: 2 });
  assert.deepEqual(leftOf(2 * DAY - 1, 0), { unit: 'hours', n: 47 });
  assert.deepEqual(leftOf(HOUR, 0), { unit: 'hours', n: 1 });
  assert.deepEqual(leftOf(42 * MIN + 7_900, 0), { unit: 'clock', text: '42:07' });
  assert.deepEqual(leftOf(42 * MIN, 0, true), { unit: 'minutes', n: 42 });
  assert.deepEqual(leftOf(0, 0), { unit: 'now' });
});

test('leftWords: singular and plural in both languages', () => {
  assert.deepEqual(leftWords({ unit: 'days', n: 1 }, 'de'), { big: '1', unit: 'Tag', still: 'Noch' });
  assert.deepEqual(leftWords({ unit: 'hours', n: 31 }, 'en'), { big: '31', unit: 'hours', still: 'In' });
  assert.equal(leftWords({ unit: 'now' }, 'de').big, 'Jetzt.');
});

test('checkAnnouncement: trims, and a button needs its link', () => {
  const ok = checkAnnouncement(base);
  assert.equal(typeof ok === 'object' && ok.title, 'bis Silvester.');
  assert.equal(checkAnnouncement({ ...base, button: 'Ansehen' }), 'button needs link');
  assert.equal(checkAnnouncement({ ...base, button: 'Ansehen', url: 'javascript:alert(1)' }), 'bad link');
  assert.equal(checkAnnouncement({ ...base, art: 'dragon' }), 'bad art');
  assert.equal(checkAnnouncement({ ...base, minVersion: 'neu' }), 'bad version');
  assert.equal(checkAnnouncement({ ...base, endsAt: 0 }), 'bad time');
  assert.equal(checkAnnouncement({ ...base, countdown: { to: DAY, style: 'number', after: { title: '' } } }), 'bad title');
});

test('isLink: paths inside the app and https pages only', () => {
  assert.ok(isLink('/guide/silvester') && isLink('https://mitda.de/x'));
  assert.ok(!isLink('//evil.example') && !isLink('http://x.de') && !isLink('mailto:a@b.de'));
});

test('isLive, fitsVersion, byRank', () => {
  assert.ok(isLive({ status: 'published', startsAt: 5, endsAt: 10 }, 5));
  assert.ok(!isLive({ status: 'published', startsAt: 5, endsAt: 10 }, 10) && !isLive({ status: 'draft', startsAt: 5, endsAt: 10 }, 6));
  assert.ok(fitsVersion({}, undefined) && fitsVersion({ minVersion: '1.49.0' }, '1.49.0') && !fitsVersion({ minVersion: '1.49.0' }, '1.48.9') && !fitsVersion({ minVersion: '1.49.0' }, undefined));
  const rows = [{ closable: true, startsAt: 9 }, { closable: false, startsAt: 1 }, { closable: true, startsAt: 5 }];
  assert.deepEqual(rows.sort(byRank).map((r) => r.startsAt), [1, 9, 5]);
});

test('textsAt and pushCopy: the count leads the title or the body; the closing texts from zero', () => {
  const a = { title: 'bis Silvester.', body: 'Schon einen Plan?', countdown: { to: 18 * DAY, style: 'number' as const, after: { title: 'Frohes Neues.' } } };
  assert.equal(textsAt(a, 0).title, 'bis Silvester.');
  assert.equal(textsAt(a, 18 * DAY).title, 'Frohes Neues.');
  assert.deepEqual(pushCopy(a, 0, 'de'), { title: '18 Tage bis Silvester.', body: 'Schon einen Plan?' });
  assert.deepEqual(pushCopy({ ...a, title: 'Silvester.', countdown: { ...a.countdown, style: 'sticker' } }, 0, 'de'), { title: 'Silvester.', body: 'Noch 18 Tage. Schon einen Plan?' });
  assert.deepEqual(pushCopy(a, 19 * DAY, 'de'), { title: 'Frohes Neues.', body: '' });
  assert.deepEqual(pushCopy({ title: 'Neu.' }, 0, 'en'), { title: 'Neu.', body: '' });
});

test('English: stands only for the German it was made from, and must mirror it', () => {
  const a = { title: 'bis Silvester.', body: 'Schon einen Plan?', button: 'Ansehen', url: '/guide/x', countdown: { to: 1, style: 'number' as const, after: { title: 'Frohes Neues.' } } };
  const said = { title: 'until New Year’s Eve.', body: 'Got a plan yet?', button: 'Have a look', after: { title: 'Happy New Year.', body: '', button: '' } };
  const en = checkEn(said, a);
  assert.ok(en && en.of === sourceOf(a));
  assert.equal(checkEn({ ...said, body: '' }, a), null);
  assert.equal(checkEn({ ...said, title: 'see https://x.de' }, a), null);
  const shown = inLang({ ...a, en: en! }, 'en');
  assert.deepEqual([shown.title, shown.button, shown.url, shown.countdown.after?.title], ['until New Year’s Eve.', 'Have a look', '/guide/x', 'Happy New Year.']);
  assert.equal(inLang({ ...a, en: en! }, 'de').title, 'bis Silvester.');
  assert.equal(inLang({ ...a, title: 'bis Ostern.', en: en! }, 'en').title, 'bis Ostern.');
});

test('targetOf and venuePath: what a link points at', async () => {
  const { targetOf, venuePath } = await import('./announce.ts');
  assert.deepEqual(targetOf('/e/abc123'), { kind: 'event', id: 'abc123' });
  assert.deepEqual(targetOf('/p/xyz'), { kind: 'place', id: 'xyz' });
  assert.deepEqual(targetOf('/lists/silvester'), { kind: 'guide', id: 'silvester' });
  // Cards written before the rename (2026-12-14) keep their target.
  assert.deepEqual(targetOf('/listen/silvester'), { kind: 'guide', id: 'silvester' });
  assert.equal(targetOf('/lists'), null);
  assert.equal(targetOf('https://mitda.de/e/abc'), null);
  assert.equal(venuePath('/manage/~/costs', 'org1'), '/manage/org1/costs');
  assert.equal(venuePath('/drop', 'org1'), '/drop');
});

test('versions: from, older than, a range; "1.40" means "1.40.0"', async () => {
  const { tidyVersion, fitsAccount } = await import('./announce.ts');
  assert.equal(tidyVersion(' 1.40 '), '1.40.0');
  assert.equal(tidyVersion(''), undefined);
  assert.equal(tidyVersion('neu'), null);
  const below = { belowVersion: '1.40.0' };
  assert.ok(fitsVersion(below, '1.39.9') && fitsVersion(below, '1.2.0') && !fitsVersion(below, '1.40.0') && !fitsVersion(below, undefined));
  const range = { minVersion: '1.30.0', belowVersion: '1.40.0' };
  assert.ok(fitsVersion(range, '1.30.0') && fitsVersion(range, '1.39.0') && !fitsVersion(range, '1.29.9') && !fitsVersion(range, '1.40.0'));
  const ok = checkAnnouncement({ ...base, belowVersion: '1.40' });
  assert.equal(typeof ok === 'object' && ok.belowVersion, '1.40.0');
  assert.equal(checkAnnouncement({ ...base, minVersion: '1.40.0', belowVersion: '1.40.0' }), 'bad version');
  // With an account, without one, either. No push to who has no account; venues carry no account limit.
  assert.ok(fitsAccount({}, false) && fitsAccount({ account: 'yes' }, true) && !fitsAccount({ account: 'yes' }, false) && fitsAccount({ account: 'no' }, false) && !fitsAccount({ account: 'no' }, true));
  const none = checkAnnouncement({ ...base, account: 'no', push: true });
  assert.equal(typeof none === 'object' && none.push, false);
  const venue = checkAnnouncement({ ...base, audience: 'venues', account: 'yes' });
  assert.equal(typeof venue === 'object' && venue.account, undefined);
});
