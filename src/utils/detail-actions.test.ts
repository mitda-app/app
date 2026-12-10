import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pickActions } from './detail-actions.ts';

test('pickActions: a missing one closes up, the order stays, one alone is no row', () => {
  assert.deepEqual(pickActions(['route', 'follow', 'tickets', 'share']), ['route', 'follow', 'tickets', 'share']);
  assert.deepEqual(pickActions(['route', 'follow', undefined, 'share']), ['route', 'follow', 'share']);
  assert.deepEqual(pickActions([null, 'follow', '', 'share']), ['follow', 'share']);
  assert.deepEqual(pickActions([null, false, undefined, 'share']), []);
});
