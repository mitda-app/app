/// <reference types="node" />
// Run: node --test convex/lib/notify.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { copyOf, type NotifyKind } from './notify.ts';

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
  'awareness.approved',
  'awareness.rejected',
  'event.cancelled',
  'event.moved',
  'event.newPlace',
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
  assert.deepEqual(copyOf({ kind: 'toString' }), { title: 'Neues in deinem Dashboard', body: 'Schau kurz rein.' });
});

test('admin pushes carry the admin badge, venue pushes do not', () => {
  assert.equal(copyOf({ kind: 'admin.digest', detail: '3 neue Funde' }).title, '🛠️ Admin · mitda heute');
  assert.equal(copyOf({ kind: 'admin.message', title: 'Bar Nord' }).title, '🛠️ Admin · Bar Nord hat geschrieben');
  assert.ok(!copyOf({ kind: 'message.new' }).title.includes('Admin'));
});
