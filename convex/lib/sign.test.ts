/// <reference types="node" />
// Run: node --test convex/lib/sign.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { daySign, liveCode, SIGN_COLORS, tickSlot } from './sign.ts';

test('daySign: stable per place and night, changes with either, needs a secret', async () => {
  const a = await daySign('s3cret', 'place1', '2026-11-27');
  assert.deepEqual(await daySign('s3cret', 'place1', '2026-11-27'), a);
  assert.ok(SIGN_COLORS.includes(a.color));
  const others = await Promise.all(['2026-11-28', '2026-11-29', '2026-11-30'].map((n) => daySign('s3cret', 'place1', n)));
  assert.ok(others.some((o) => o.word !== a.word || o.color !== a.color));
  await assert.rejects(daySign('', 'place1', '2026-11-27'));
});

test('liveCode: two digits, moves with the slot', async () => {
  const slot = tickSlot(Date.parse('2026-11-27T20:00:00Z'));
  const codes = await Promise.all([0, 1, 2, 3].map((i) => liveCode('s3cret', 'r1', slot + i)));
  for (const c of codes) assert.match(c, /^\d\d$/);
  assert.ok(new Set(codes).size > 1);
});
