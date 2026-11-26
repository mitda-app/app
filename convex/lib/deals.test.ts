/// <reference types="node" />
// Run: node --test convex/lib/deals.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dealValidAt } from './deals.ts';

const TZ = 'Europe/Berlin';
type D = Parameters<typeof dealValidAt>[0];
const deal = (d: Partial<D>) => ({ validWeekdays: [], ...d }) as D;
const at = (iso: string) => Date.parse(iso);

test('dealValidAt: weekdays and times are city local', () => {
  const thu = deal({ validWeekdays: [4], validFromTime: '18:00', validToTime: '22:00' });
  assert.equal(dealValidAt(thu, at('2026-11-26T17:00:00Z'), TZ), true); // Thu 18:00 Berlin
  assert.equal(dealValidAt(thu, at('2026-11-26T16:59:00Z'), TZ), false);
  assert.equal(dealValidAt(thu, at('2026-11-26T21:01:00Z'), TZ), false);
  assert.equal(dealValidAt(thu, at('2026-11-27T17:00:00Z'), TZ), false); // Friday
  assert.equal(dealValidAt(deal({}), at('2026-11-27T03:00:00Z'), TZ), true);
});

test('dealValidAt: ranges past midnight wrap, date limits apply', () => {
  const night = deal({ validFromTime: '20:00', validToTime: '02:00' });
  assert.equal(dealValidAt(night, at('2026-11-26T22:30:00Z'), TZ), true); // 23:30
  assert.equal(dealValidAt(night, at('2026-11-27T00:30:00Z'), TZ), true); // 01:30
  assert.equal(dealValidAt(night, at('2026-11-27T11:00:00Z'), TZ), false);
  const dated = deal({ validFromDate: at('2026-12-01T00:00:00Z'), validToDate: at('2026-12-31T00:00:00Z') });
  assert.equal(dealValidAt(dated, at('2026-11-30T12:00:00Z'), TZ), false);
  assert.equal(dealValidAt(dated, at('2026-12-15T12:00:00Z'), TZ), true);
  assert.equal(dealValidAt(dated, at('2027-01-01T12:00:00Z'), TZ), false);
});
