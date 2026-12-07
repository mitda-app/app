/// <reference types="node" />
// Run: node --test src/widgets/core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CREW_FRESH_MS, crewSlots, expire, lastStart, MIN, names, nextSlots, tonightSlots, type Card, type Entry, type Slot } from './core.ts';

const H = 60 * MIN;
const at = (slots: Slot[], now: number) => slots.filter((s) => s.from <= now).at(-1)?.card;
const entry = (title: string, until: number): Entry => ({ title, line: '20:00', url: `/e/${title}`, until });
const empty: Card = { kicker: '', title: 'Was geht heute?', url: '/' };

test('tonight: the lead changes when it is over, a night with nothing left and the time after the week are empty', () => {
  const slots = tonightSlots(
    [
      { from: 0, kicker: 'Heute Abend', entries: [entry('a', 3 * H), entry('b', 5 * H), entry('c', 4 * H)] },
      { from: 24 * H, kicker: 'Morgen', entries: [] },
    ],
    empty,
    48 * H,
  );
  assert.deepEqual([at(slots, H)?.title, at(slots, H)?.rows?.map((r) => r.title)], ['a', ['b', 'c']]);
  assert.equal(at(slots, 3 * H)?.title, 'b');
  assert.equal(at(slots, 4.5 * H)?.rows?.length, 0);
  assert.deepEqual([at(slots, 6 * H)?.title, at(slots, 6 * H)?.kicker], [empty.title, 'Heute Abend']);
  assert.equal(at(slots, 30 * H)?.kicker, 'Morgen');
  assert.deepEqual(at(slots, 50 * H), empty);
});

test('next: the fixed thing, "Heute" on its day, the question after it, then the rest', () => {
  const labels = { kicker: 'Als Nächstes', today: 'Heute', ask: 'Wie war’s?', askKicker: 'Gestern' };
  const rest: Card = { kicker: 'Gemerkt', title: 'x', url: '/plans' };
  const fixed = [{ ...entry('quiz', 50 * H), startsAt: 44 * H, dayFrom: 30 * H }];
  const slots = nextSlots(fixed, labels, rest, H, 8 * H);
  assert.equal(at(slots, 2 * H)?.kicker, 'Als Nächstes');
  assert.equal(at(slots, 31 * H)?.kicker, 'Heute');
  assert.deepEqual([at(slots, 51 * H)?.kicker, at(slots, 51 * H)?.line], ['Gestern', 'Wie war’s?']);
  assert.deepEqual(at(slots, 59 * H), rest);
  assert.deepEqual(nextSlots([], labels, rest, H, 8 * H), [{ from: H, card: rest }]);
  // Two in a row: the second follows without the question in between.
  const two = nextSlots([...fixed, { ...entry('club', 54 * H), startsAt: 51 * H, dayFrom: 30 * H }], labels, rest, H, 8 * H);
  assert.equal(at(two, 51 * H)?.title, 'club');
});

test('expire: a card that can go stale ends by itself, wherever the timeline shows it', () => {
  const labels = { kicker: 'Als Nächstes', today: 'Heute', ask: 'Wie war’s?', askKicker: 'Gestern' };
  const rest: Card = { kicker: 'Heute Abend', title: 'tonight’s pick', url: '/e/x' };
  const fixed = [{ ...entry('quiz', 50 * H), startsAt: 44 * H, dayFrom: 30 * H }];
  // Showing now, over at 5 h.
  const alone = expire(nextSlots([], labels, rest, H, 8 * H), rest, 5 * H, empty);
  assert.deepEqual([at(alone, 4 * H), at(alone, 5 * H)], [rest, empty]);
  // Due again after the plan, long after it went stale.
  const later = expire(nextSlots(fixed, labels, rest, H, 8 * H), rest, 5 * H, empty);
  assert.deepEqual([at(later, 2 * H)?.title, at(later, 59 * H)], ['quiz', empty]);
  // Never stale: nothing changes.
  const slots = nextSlots(fixed, labels, rest, H, 8 * H);
  assert.deepEqual(expire(slots, rest, Infinity, empty), slots);
});

test('crew: who is out shows for 30 minutes after the server said so, never past the night', () => {
  const quiet: Card = { kicker: 'Crew', title: 'Heute noch keiner unterwegs', url: '/crew' };
  const labels = { kicker: 'Crew', tonight: 'Crew · Heute', one: '%{names} ist unterwegs', many: '%{names} sind unterwegs', and: 'und', quiet };
  const out = [{ name: 'Lena', title: 'Quiz', line: '20:00' }, { name: 'Max' }];
  const plans = [{ title: 'Konzert', line: 'Fr 20:00 · Lena', startsAt: 40 * H, faces: ['L'] }];
  const slots = crewSlots(out, plans, labels, 0, 0, 10 * H);
  assert.deepEqual([at(slots, 0)?.title, at(slots, 0)?.line, at(slots, 0)?.faces], ['Lena und Max sind unterwegs', 'Lena · Quiz · 20:00', ['L', 'M']]);
  assert.equal(at(slots, CREW_FRESH_MS - 1)?.kicker, 'Crew · Heute');
  assert.deepEqual([at(slots, CREW_FRESH_MS)?.title, at(slots, CREW_FRESH_MS)?.side], ['Konzert', { faces: ['L'] }]);
  assert.deepEqual(at(slots, 41 * H), quiet);
  // Heard too long ago (a late push): nothing is claimed.
  assert.equal(at(crewSlots(out, [], labels, 0, H, 10 * H), H)?.title, quiet.title);
  // The night ends before the 30 minutes do.
  assert.equal(at(crewSlots(out, [], labels, 0, 0, 10 * MIN), 10 * MIN)?.title, quiet.title);
  assert.equal(at(crewSlots([{ name: 'Lena' }], [], labels, 0, 0, H), 0)?.title, 'Lena ist unterwegs');
  assert.equal(names(['A', 'B', 'C', 'D'], 'und'), 'A, B +2');
});

test('crew on Android: "nobody out tonight" ends with the night, also after a plan days later', () => {
  const quiet: Card = { kicker: 'Crew', title: 'Heute noch niemand unterwegs', url: '/crew' };
  const neutral: Card = { kicker: 'Crew', title: 'Deine Crew', url: '/crew' };
  const labels = { kicker: 'Crew', tonight: 'Crew · Heute', one: '%{names} ist unterwegs', many: '%{names} sind unterwegs', and: 'und', quiet };
  // Opened with nobody out: quiet tonight, nothing about tonight two days on.
  const calm = expire(crewSlots([], [], labels, 0, 0, 10 * H), quiet, 10 * H, neutral);
  assert.deepEqual([at(calm, 9 * H), at(calm, 10 * H), at(calm, 51 * H)], [quiet, neutral, neutral]);
  // Someone out and a plan on Wednesday: the claim, the plan (true until it starts), then neutral, never "nobody out".
  const plans = [{ title: 'Konzert', line: 'Mi., 20:00 · Lena', startsAt: 40 * H }];
  const busy = expire(crewSlots([{ name: 'Lena' }], plans, labels, 0, 0, 10 * H), quiet, 10 * H, neutral);
  assert.deepEqual([at(busy, 0)?.title, at(busy, H)?.title, at(busy, 39 * H)?.title, at(busy, 41 * H)], ['Lena ist unterwegs', 'Konzert', 'Konzert', neutral]);
});

test('lastStart: the latest option still on', () => {
  assert.equal(lastStart([{ startsAt: 5 }, { startsAt: 9, cancelled: true }, { startsAt: 7 }]), 7);
  assert.equal(lastStart([{ startsAt: 9, cancelled: true }]), undefined);
});
