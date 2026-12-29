/// <reference types="node" />
// Run: node --test convex/feed.test.ts
// Every list of what is on reads through `eventsIn`. It finds runs of several days by a stored mark, and an event without
// one by its start: whether marked, half marked or not at all, the list must be what reading the whole week gives.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';
import { MAX_RUN_MS, stillOn } from './lib/span.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const TZ = 'Europe/Berlin';
const { eventsIn, markLongRun } = await bundle("export { eventsIn } from './feed'; export { markLongRun } from './lib/longRun';");

type Event = { _id: string; startsAt: number; endsAt?: number; longUntil?: number };

test('eventsIn: the same events with, without and half way through the marks', async () => {
  const { db, of } = world();
  const cityId = await db.insert('cities', { timezone: TZ });
  const base = Date.UTC(2027, 5, 11);
  // Starts from 20 days before to 5 after; lengths: open end, a night, up to a day, a festival, exactly a day or a week, an exhibition.
  const lengths = [undefined, 3 * HOUR, 10 * HOUR, DAY, DAY + HOUR, 2 * DAY, 4 * DAY, 7 * DAY, 7 * DAY + HOUR, 18 * DAY];
  for (let h = -20 * 24; h < 5 * 24; h += 5) {
    for (const [i, len] of lengths.entries()) {
      const startsAt = base + h * HOUR + i * 60_000;
      const endsAt = len === undefined ? undefined : startsAt + len;
      await db.insert('events', { cityId, status: 'published', startsAt, endsAt, longUntil: len && len > MAX_RUN_MS ? endsAt : undefined });
    }
  }
  const all = of('events') as Event[];
  const expected = (from: number, to: number | undefined, long: boolean) =>
    all.filter((e) => (e.startsAt >= from ? to === undefined || e.startsAt < to : e.startsAt < from - MAX_RUN_MS ? long && (e.longUntil ?? 0) > from : stillOn(e, from, TZ)));
  const ids = (events: Event[]) => events.map((e) => e._id).sort();

  const same = async () => {
    for (let h = 0; h < 48; h += 3)
      for (const long of [true, false])
        for (const to of [base + 3 * DAY, undefined]) {
          const from = base + h * HOUR;
          const got: Event[] = await eventsIn({ db }, cityId, from, to, { long });
          assert.deepEqual(ids(got), ids(expected(from, to, long)), `from +${h} h, long ${long}`);
          const recent = got.filter((e) => e.startsAt >= from - MAX_RUN_MS).map((e) => e.startsAt);
          assert.deepEqual(recent, [...recent].sort((a, b) => a - b), 'by start');
        }
  };
  await same();
  for (const e of all.filter((_, i) => i % 2)) await markLongRun({ db }, e._id);
  await same();
  for (const e of all) await markLongRun({ db }, e._id);
  assert.ok(all.every((e) => 'runUntil' in e && (e as { runUntil?: unknown }).runUntil !== undefined));
  await same();
});
