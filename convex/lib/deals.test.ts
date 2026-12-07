/// <reference types="node" />
// Run: node --test convex/lib/deals.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dealPhase, dealValidAt, pickDeal, shadowedBy } from './deals.ts';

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

test('dealValidAt: the hours after midnight belong to the evening before', () => {
  // "Di 20:00–02:00": 2026-12-08 is a Tuesday.
  const tue = deal({ validWeekdays: [2], validFromTime: '20:00', validToTime: '02:00' });
  assert.equal(dealValidAt(tue, at('2026-12-08T00:00:00Z'), TZ), false); // Tue 01:00: Monday's night
  assert.equal(dealValidAt(tue, at('2026-12-08T19:00:00Z'), TZ), true); // Tue 20:00
  assert.equal(dealValidAt(tue, at('2026-12-09T00:30:00Z'), TZ), true); // Wed 01:30: still Tuesday's night
  assert.equal(dealValidAt(tue, at('2026-12-09T01:01:00Z'), TZ), false); // Wed 02:01
  assert.equal(dealValidAt(tue, at('2026-12-09T19:30:00Z'), TZ), false); // Wed 20:30
});

test('dealValidAt: a deal for one day lasts to the end of its night', () => {
  // "Deal für heute", made on Tue 2026-12-08 in Berlin: that weekday, that date, no hours.
  const today = deal({ validWeekdays: [2], validFromDate: at('2026-12-07T23:00:00Z'), validToDate: at('2026-12-08T22:59:59.999Z') });
  assert.equal(dealValidAt(today, at('2026-12-08T00:30:00Z'), TZ), false); // Tue 01:30: Monday's night
  assert.equal(dealValidAt(today, at('2026-12-08T11:00:00Z'), TZ), true);
  assert.equal(dealValidAt(today, at('2026-12-09T00:30:00Z'), TZ), true); // Wed 01:30
  assert.equal(dealValidAt(today, at('2026-12-09T05:30:00Z'), TZ), false); // Wed 06:30
  // Dates and a window that wraps: the last night runs to its own end, the night after is out.
  const last = deal({ validFromTime: '20:00', validToTime: '02:00', validToDate: at('2026-12-08T22:59:59.999Z') });
  assert.equal(dealValidAt(last, at('2026-12-09T00:30:00Z'), TZ), true);
  assert.equal(dealValidAt(last, at('2026-12-09T19:30:00Z'), TZ), false);
  // An open end runs to 06:00, an end alone starts there.
  assert.equal(dealValidAt(deal({ validFromTime: '20:00' }), at('2026-12-09T03:00:00Z'), TZ), true); // 04:00
  assert.equal(dealValidAt(deal({ validFromTime: '20:00' }), at('2026-12-09T09:00:00Z'), TZ), false);
  assert.equal(dealValidAt(deal({ validToTime: '22:00' }), at('2026-12-09T03:00:00Z'), TZ), false);
});

test('dealPhase: ended after the last night, upcoming before the first', () => {
  const d = deal({ validFromDate: at('2026-12-07T23:00:00Z'), validToDate: at('2026-12-08T22:59:59.999Z') });
  assert.equal(dealPhase(d, at('2026-12-07T12:00:00Z'), TZ), 'upcoming');
  assert.equal(dealPhase(d, at('2026-12-08T12:00:00Z'), TZ), null);
  assert.equal(dealPhase(d, at('2026-12-09T03:00:00Z'), TZ), null); // Wed 04:00: still its night
  assert.equal(dealPhase(d, at('2026-12-09T06:00:00Z'), TZ), 'ended');
  assert.equal(dealPhase(deal({}), 0, TZ), null);
});

test('pickDeal: the deal valid then; a dated one beats a standing one, then the newer', () => {
  const standing = { ...deal({ validFromTime: '20:00', validToTime: '02:00' }), _creationTime: 1, title: 'Immer' };
  const today = { ...deal({ validFromDate: at('2026-12-07T23:00:00Z'), validToDate: at('2026-12-08T22:59:59.999Z') }), _creationTime: 2, title: 'Heute' };
  const newer = { ...standing, _creationTime: 3, title: 'Neu' };
  const evening = at('2026-12-08T20:00:00Z');
  assert.equal(pickDeal([standing, today], evening, TZ), today);
  assert.equal(pickDeal([standing, today], at('2026-12-09T20:00:00Z'), TZ), standing); // the day after
  assert.equal(pickDeal([standing, newer], evening, TZ), newer);
  assert.equal(pickDeal([standing], at('2026-12-08T11:00:00Z'), TZ), null);
  // The dashboard: the standing deal is behind tonight, the dated one is not; nothing is behind the day after.
  assert.equal(shadowedBy(standing, [today], at('2026-12-08T11:00:00Z'), TZ), 'Heute');
  assert.equal(shadowedBy(today, [standing], at('2026-12-08T11:00:00Z'), TZ), null);
  assert.equal(shadowedBy(standing, [today], at('2026-12-09T11:00:00Z'), TZ), null);
});
