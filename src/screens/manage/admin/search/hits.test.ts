/// <reference types="node" />
// Run: node --test src/screens/manage/admin/search/hits.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groupHits, hitBadge, hitPath, type Hit } from './hits.ts';

const hit = (kind: Hit['kind'], over: Partial<Hit> = {}): Hit => ({ kind, id: `${kind}1`, title: 'Atomino', subtitle: null, organizerId: null, status: null, ...over });

test('hits group by kind in a fixed order, empty kinds left out, server order kept', () => {
  const groups = groupHits([hit('user'), hit('event', { id: 'e1' }), hit('venue'), hit('event', { id: 'e2' })]);
  assert.deepEqual(
    groups.map((g) => [g.kind, g.hits.map((h) => h.id)]),
    [
      ['venue', ['venue1']],
      ['event', ['e1', 'e2']],
      ['user', ['user1']],
    ],
  );
  assert.deepEqual(groupHits([]), []);
});

test('each kind opens where an admin works on it', () => {
  assert.equal(hitPath(hit('venue')), '/manage/admin/organizer/venue1');
  assert.equal(hitPath(hit('place')), '/manage/admin/place/place1');
  assert.equal(hitPath(hit('event', { organizerId: 'o1' })), '/manage/admin/event/event1');
  assert.equal(hitPath(hit('event')), '/manage/admin/event/event1');
  assert.equal(hitPath(hit('deal', { organizerId: 'o1' })), '/manage/o1/deal/deal1');
  assert.equal(hitPath(hit('deal')), '/manage/admin/program?view=deals');
  assert.equal(hitPath(hit('user', { title: 'Lena Groß' })), '/manage/admin/users?user=user1&q=Lena%20Gro%C3%9F');
  assert.equal(hitPath(hit('user', { title: '–' })), '/manage/admin/users?user=user1');
});

test('a page, a source: their own address, pages first', () => {
  assert.equal(hitPath(hit('page', { path: '/manage/admin/jobs' })), '/manage/admin/jobs');
  assert.equal(hitPath(hit('source')), '/manage/admin/source/source1');
  assert.equal(groupHits([hit('user'), hit('page')])[0].kind, 'page');
});

test('only what waits or is off gets a badge', () => {
  assert.deepEqual(hitBadge('pending'), { key: 'manage.shell.pending', muted: false });
  assert.deepEqual(hitBadge('hidden'), { key: 'manage.shell.hidden', muted: true });
  assert.deepEqual(hitBadge('banned'), { key: 'manage.admin.banned', muted: true });
  assert.deepEqual(hitBadge('admin'), { key: 'manage.shell.admin', muted: false });
  assert.equal(hitBadge('published'), undefined);
  assert.equal(hitBadge('active'), undefined);
  assert.equal(hitBadge(null), undefined);
});
