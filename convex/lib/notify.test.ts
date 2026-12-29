/// <reference types="node" />
// Run: node --test convex/lib/notify.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundleAt, CHANNEL, channelFor, copyOf, isUrgent, langOf, newsArgs, PUSH_KINDS, pushText, wants, type NotifyKind, type PushKey } from './notify.ts';

const KINDS: NotifyKind[] = [
  'item.approved',
  'item.rejected',
  'item.hidden',
  'place.published',
  'place.changeApproved',
  'place.changeRejected',
  'request.approved',
  'message.new',
  'item.approvedEdited',
  'trust.changed',
  'admin.message',
  'admin.digest',
  'request.rejected',
  'campaign.low',
  'terms.changed',
  'terms.soon',
  'awareness.approved',
  'awareness.rejected',
  'event.cancelled',
  'event.moved',
  'event.newPlace',
  'tip.first',
  'tip.morning',
  'tip.near',
  'tip.repeat',
  'tip.sign',
];

test('event changes: cancelled carries the reason, moved and new place say where things stand now', () => {
  assert.deepEqual(copyOf({ kind: 'event.cancelled', title: 'Quiznacht, Weltecho', detail: 'Der Quizmaster ist krank.' }), {
    title: 'Fällt aus: Quiznacht, Weltecho',
    body: 'Der Quizmaster ist krank.',
  });
  assert.deepEqual(copyOf({ kind: 'event.moved', title: 'Quiznacht', detail: 'Fr 21:00' }), { title: 'Neue Zeit: Quiznacht', body: 'Jetzt Fr 21:00' });
  assert.deepEqual(copyOf({ kind: 'event.newPlace', title: 'Quiznacht', detail: 'Atomino' }), { title: 'Neuer Place: Quiznacht', body: 'Jetzt: Atomino' });
});

test('approved item names the item', () => {
  assert.equal(copyOf({ kind: 'item.approved', title: 'Quiznacht' }, 'de').title, 'Quiznacht ist live');
});

test('rejected item carries the reason as body', () => {
  assert.deepEqual(copyOf({ kind: 'item.rejected', title: 'Quiznacht', detail: 'Bitte Uhrzeit ergänzen.' }, 'de'), {
    title: 'Quiznacht braucht noch eine Änderung',
    body: 'Bitte Uhrzeit ergänzen.',
  });
});

test('every kind has a title and a body, with and without title/detail', () => {
  for (const kind of KINDS) {
    for (const n of [{ kind }, { kind, title: ' ', detail: '' }, { kind, title: 'Bar Nord', detail: 'Grund' }]) {
      const c = copyOf(n);
      assert.ok(c.title.trim() && c.body.trim(), kind);
      assert.ok(!/undefined/.test(c.title + c.body), kind);
    }
  }
});

test('kinds with a reason show it', () => {
  for (const kind of ['item.rejected', 'item.hidden', 'place.changeRejected', 'request.rejected', 'awareness.rejected']) {
    assert.equal(copyOf({ kind, title: 'Bar Nord', detail: 'Grund' }).body, 'Grund');
  }
});

test('unknown kind falls back instead of throwing', () => {
  assert.deepEqual(copyOf({ kind: 'toString' }), { title: 'Neues in Mein Place', body: 'Schau kurz rein.' });
});

test('admin pushes carry the admin badge, venue pushes do not', () => {
  assert.equal(copyOf({ kind: 'admin.digest', detail: '3 neue Funde' }).title, '🛠️ Admin · mitda heute');
  assert.equal(copyOf({ kind: 'admin.message', title: 'Bar Nord' }).title, '🛠️ Admin · Bar Nord hat geschrieben');
  assert.ok(!copyOf({ kind: 'message.new' }).title.includes('Admin'));
});

// --- Language, kinds, bundles (1.45) ---

const TZ = 'Europe/Berlin';
const at = (iso: string) => Date.parse(iso);

test('the recipient language picks the text; anything but en is German', () => {
  assert.equal(langOf('en'), 'en');
  for (const x of [undefined, null, 'de', 'fr', 'EN']) assert.equal(langOf(x), 'de');
  assert.equal(copyOf({ kind: 'item.approved', title: 'Quiznacht' }, 'en').title, 'Quiznacht is live');
  assert.deepEqual(copyOf({ kind: 'toString' }, 'en'), { title: 'News in My Place', body: 'Have a quick look.' });
  // What a person wrote stays as written, in either language.
  assert.equal(copyOf({ kind: 'item.rejected', title: 'Quiznacht', detail: 'Bitte Uhrzeit ergänzen.' }, 'en').body, 'Bitte Uhrzeit ergänzen.');
  // Admin alerts stay German.
  assert.equal(copyOf({ kind: 'admin.digest' }, 'en').title, copyOf({ kind: 'admin.digest' }, 'de').title);
});

test('every venue notice has an English text', () => {
  for (const kind of KINDS) {
    const c = copyOf({ kind, title: 'Bar Nord' }, 'en');
    assert.ok(c.title.trim() && c.body.trim() && !/undefined/.test(c.title + c.body), kind);
    if (!kind.startsWith('admin.')) assert.notDeepEqual(c, copyOf({ kind, title: 'Bar Nord' }, 'de'), kind);
  }
});

test('pushText: one text per language, names fall back, times follow the language', () => {
  assert.deepEqual(pushText('crew.joined', { name: 'Lena' }, 'de'), { title: 'Lena ist jetzt in deiner Crew', body: 'Über deinen Crew-Link dazugekommen.', kind: 'plans', mail: undefined });
  assert.match(pushText('account.termsSoon', { from: Date.UTC(2027, 2, 1, 12) }, 'de').body, /ab 1\. März 2027/);
  assert.equal(pushText('crew.joined', {}, 'en').title, 'Someone is in your crew now');
  const fixed = { title: 'Quiznacht', place: 'Weltecho', at: at('2026-12-11T20:00:00Z'), tz: TZ };
  assert.equal(pushText('plan.fixed', fixed, 'de').body, 'Fr., 21:00 · Weltecho');
  assert.equal(pushText('plan.fixed', fixed, 'en').body, 'Fri, 21:00 · Weltecho');
  assert.equal(pushText('plan.fixed', fixed, 'en').mail?.title, 'It’s fixed.');
  // Far enough ahead that the weekday alone could mean another week: with the date.
  const moved = { title: 'Quiznacht', at: at('2026-12-25T20:00:00Z'), now: at('2026-12-07T10:00:00Z'), tz: TZ };
  assert.deepEqual(pushText('event.moved', moved, 'de'), { ...copyOf({ kind: 'event.moved', title: 'Quiznacht', detail: 'Fr., 25.12., 21:00' }), kind: 'plans', mail: pushText('event.moved', moved, 'de').mail });
  assert.equal(pushText('event.moved', moved, 'en').body, 'Now Fri, 25 Dec, 21:00');
  assert.equal(pushText('event.cancelled', { title: 'Quiznacht', place: 'Weltecho', reason: 'Der Quizmaster ist krank.' }, 'en').title, 'Cancelled: Quiznacht, Weltecho');
  assert.equal(pushText('plan.vote', { name: 'Lena', news: 'Vorn: A', newsEn: 'In front: A' }, 'en').body, 'In front: A');
  assert.equal(pushText('plan.vote', { name: 'Lena', out: 1 }, 'de').title, 'Lena kann diesmal nicht');
  assert.equal(pushText('round.say', { name: 'Lena', say: 'late', event: 'Quiznacht' }, 'en').title, 'Lena will be 10 min late');
  assert.equal(pushText('drop.out', { title: 'Raus mit euch', titleEn: 'Out you go' }, 'en').title, 'Out you go');
  assert.equal(pushText('drop.out', { title: 'Raus mit euch' }, 'en').title, 'Raus mit euch'); // no translation yet: the German title
  assert.equal(pushText('admin', { title: 'Funde', body: '3 neue' }, 'en').title, '🛠️ Admin · Funde');
});

test('every text has both languages, a kind, and no hole', () => {
  const keys: PushKey[] = ['crew.joined', 'crew.plan', 'crew.out', 'crew.coming', 'crew.mutual', 'crew.ask', 'crew.yes', 'crew.home', 'round.no', 'round.out', 'round.crew', 'round.meet', 'round.ask', 'round.yes', 'round.cancelled', 'round.closed', 'round.off', 'round.say', 'gathering.changed', 'gathering.cancelled', 'plan.fixed', 'plan.vote', 'event.cancelled', 'event.moved', 'event.newPlace', 'follow.news', 'visit.ask', 'drop.out'];
  const args = { name: 'Lena', event: 'Quiznacht', title: 'Quiznacht', place: 'Weltecho', at: at('2026-12-11T20:00:00Z'), tz: TZ, say: 'here', one: 'event', titles: 'Quiznacht' };
  for (const key of keys) {
    for (const a of [args, {}]) {
      const [de, en] = [pushText(key, a, 'de'), pushText(key, a, 'en')];
      for (const c of [de, en]) assert.ok(c.title.trim() && !/undefined/.test(c.title + c.body + JSON.stringify(c.mail ?? '')), key);
      if (a === args) assert.notEqual(`${de.title}|${de.body}`, `${en.title}|${en.body}`, key);
      assert.ok(['drop', 'plans', 'places', 'morning'].includes(de.kind), key);
    }
  }
});

test('the mail that stands in for a push: only where the web was promised one', () => {
  const withMail: PushKey[] = ['event.cancelled', 'event.moved', 'event.newPlace', 'plan.vote', 'plan.fixed', 'round.ask', 'round.yes', 'round.no', 'round.meet', 'round.out', 'round.cancelled', 'round.closed', 'round.off', 'gathering.changed', 'gathering.cancelled'];
  for (const key of withMail) assert.ok(pushText(key, { name: 'Lena', title: 'Quiznacht' }, 'en').mail?.footer, key);
  for (const key of ['crew.out', 'follow.news', 'visit.ask', 'drop.out', 'round.say'] as const) assert.equal(pushText(key, {}, 'de').mail, undefined, key);
});

test('a sound on an iPhone: only what someone on their way has to notice', () => {
  for (const key of ['round.meet', 'round.yes', 'round.cancelled', 'event.cancelled', 'gathering.cancelled'] as const) assert.ok(isUrgent(key), key);
  for (const key of ['drop.out', 'crew.out', 'plan.vote', 'follow.news', 'visit.ask'] as const) assert.ok(!isUrgent(key), key);
  assert.ok(isUrgent('round.say', { say: 'where' }));
  assert.ok(!isUrgent('round.say', { say: 'home' }));
});

test('switches: the Drop is opt-in, the other kinds are on until switched off, default always goes', () => {
  assert.equal(wants({}, 'drop'), false);
  assert.equal(wants({ dropOptIn: true }, 'drop'), true);
  for (const kind of ['plans', 'places', 'morning'] as const) {
    assert.equal(wants({}, kind), true);
    assert.equal(wants({ pushOff: [kind] }, kind), false);
  }
  assert.equal(wants({ pushOff: ['plans'] }, 'places'), true);
  assert.equal(wants({ pushOff: ['plans', 'places', 'morning'] }, 'default'), true);
});

test('channels: named only for a device that has it; their ids sort in the order of the settings', () => {
  assert.equal(channelFor({ channels: ['default', '2-plans'] }, 'plans'), '2-plans');
  assert.equal(channelFor({ channels: ['default'] }, 'morning'), undefined);
  assert.equal(channelFor({}, 'plans'), undefined); // a build from before channels were sent
  assert.deepEqual(PUSH_KINDS.map((k) => CHANNEL[k]), [...PUSH_KINDS.map((k) => CHANNEL[k])].sort());
});

test('Folgen bundles: one item keeps its wording, several are counted', () => {
  const e = (title: string) => ({ kind: 'event' as const, title });
  const text = (items: Parameters<typeof newsArgs>[0], lang: 'de' | 'en' = 'de') => pushText('follow.news', { name: 'Weltecho', ...newsArgs(items) }, lang);
  assert.deepEqual(text([e('Quiznacht')]), { title: 'Weltecho', body: 'Neu: Quiznacht', kind: 'places', mail: undefined });
  assert.equal(text([{ kind: 'deal', title: '2 für 1' }]).body, 'Neuer Deal: 2 für 1');
  assert.equal(text([{ kind: 'series', title: 'Kneipenquiz' }], 'en').body, 'New series: Kneipenquiz');
  assert.equal(text([e('A'), e('B'), e('C')]).body, '3 neue Events: A, B, C');
  assert.equal(text([e('A'), e('B'), e('C'), e('D')], 'en').body, '4 new events: A, B, C …');
  assert.equal(text([e('A'), { kind: 'series', title: 'B' }, { kind: 'deal', title: 'C' }]).body, '2 neue Events und 1 neuer Deal: A, B, C');
  assert.equal(text([{ kind: 'deal', title: 'A' }, { kind: 'deal', title: 'B' }], 'en').body, '2 new deals: A, B');
});

test('Folgen bundles go out ten minutes later, and wait out the night until 08:00', () => {
  const iso = (ms: number) => new Date(ms).toISOString();
  assert.equal(iso(bundleAt(at('2026-12-07T14:00:00Z'), TZ)), '2026-12-07T14:10:00.000Z'); // 15:00 local
  assert.equal(iso(bundleAt(at('2026-12-07T21:49:00Z'), TZ)), '2026-12-07T21:59:00.000Z'); // 22:59 local: still goes
  assert.equal(iso(bundleAt(at('2026-12-07T21:50:00Z'), TZ)), '2026-12-08T07:00:00.000Z'); // 23:00 local: tomorrow 08:00
  assert.equal(iso(bundleAt(at('2026-12-08T02:00:00Z'), TZ)), '2026-12-08T07:00:00.000Z'); // 03:00 local: today 08:00
  assert.equal(iso(bundleAt(at('2026-12-08T06:50:00Z'), TZ)), '2026-12-08T07:00:00.000Z'); // 07:50 local + 10 min = 08:00
});

test('an item that starts before its bundle would go out is sent at once', () => {
  const iso = (ms: number) => new Date(ms).toISOString();
  // Published 20:00 for 20:05: now, not at 20:10 when it has begun.
  assert.equal(iso(bundleAt(at('2026-12-07T19:00:00Z'), TZ, at('2026-12-07T19:05:00Z'))), '2026-12-07T19:00:00.000Z');
  // Published 22:55 for 23:30: now, not at 08:00.
  assert.equal(iso(bundleAt(at('2026-12-07T21:55:00Z'), TZ, at('2026-12-07T22:30:00Z'))), '2026-12-07T21:55:00.000Z');
  // In the night for the same night: now. For tomorrow evening: it waits until 08:00.
  assert.equal(iso(bundleAt(at('2026-12-08T00:30:00Z'), TZ, at('2026-12-08T02:00:00Z'))), '2026-12-08T00:30:00.000Z');
  assert.equal(iso(bundleAt(at('2026-12-07T22:30:00Z'), TZ, at('2026-12-08T19:00:00Z'))), '2026-12-08T07:00:00.000Z');
  // Starts well after the ten minutes: the usual window. A deal has no start.
  assert.equal(iso(bundleAt(at('2026-12-07T14:00:00Z'), TZ, at('2026-12-07T19:00:00Z'))), '2026-12-07T14:10:00.000Z');
  assert.equal(iso(bundleAt(at('2026-12-07T14:00:00Z'), TZ)), '2026-12-07T14:10:00.000Z');
});
