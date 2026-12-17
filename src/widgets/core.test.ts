/// <reference types="node" />
// Run: node --test src/widgets/core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CREW_FRESH_MS, crewSlots, expire, lastStart, MIN, names, nextSlots, tonightSlots, type Card, type Entry, type Slot } from './core.ts';

const H = 60 * MIN;
const at = (slots: Slot[], now: number) => slots.filter((s) => s.from <= now).at(-1)?.card;
const entry = (title: string, until: number): Entry => ({ title, time: '20:00', where: 'Bar', url: `/e/${title}`, until });
const empty: Card = { title: 'Heute steht nichts an', quiet: true, url: '/' };

test('tonight: the lead changes when it is over, a night with nothing left and the time after the week are empty', () => {
  const slots = tonightSlots(
    [
      { from: 0, rowsLabel: 'Auch heute', entries: [entry('a', 3 * H), { ...entry('b', 5 * H), deal: { size: '4+', label: 'Gruppen-Deal' } }, entry('c', 4 * H)] },
      { from: 24 * H, entries: [] },
    ],
    empty,
    48 * H,
  );
  assert.deepEqual([at(slots, H)?.title, at(slots, H)?.rowsLabel, at(slots, H)?.rows], ['a', 'Auch heute', [{ title: 'b', time: '20:00', where: 'Bar', deal: '4+' }, { title: 'c', time: '20:00', where: 'Bar', deal: undefined }]]);
  assert.equal(at(slots, 3 * H)?.title, 'b');
  // Nothing else on: no rows, and no heading over none.
  assert.deepEqual([at(slots, 4.5 * H)?.rows?.length, at(slots, 4.5 * H)?.rowsLabel], [0, undefined]);
  assert.deepEqual([at(slots, 6 * H), at(slots, 30 * H), at(slots, 50 * H)], [empty, empty, empty]);
});

test('next: the fixed thing, "Heute" on its day, the question after it, then the rest', () => {
  const labels = { today: 'Heute', ask: 'Wie war’s?', askKicker: 'Gestern' };
  const rest: Card = { label: 'Gemerkt', title: 'x', url: '/plans' };
  const fixed = [{ ...entry('quiz', 50 * H), startsAt: 44 * H, dayFrom: 30 * H, day: 'Samstag' }];
  const slots = nextSlots(fixed, labels, rest, H, 8 * H);
  // Only what a widget draws is on the card.
  assert.deepEqual(at(slots, 2 * H), { title: 'quiz', time: '20:00', where: 'Bar', url: '/e/quiz', label: 'Samstag' });
  assert.equal(at(slots, 31 * H)?.label, 'Heute');
  assert.deepEqual([at(slots, 51 * H)?.label, at(slots, 51 * H)?.title, at(slots, 51 * H)?.line], ['Gestern', 'Wie war’s?', 'quiz']);
  assert.deepEqual(at(slots, 59 * H), rest);
  assert.deepEqual(nextSlots([], labels, rest, H, 8 * H), [{ from: H, card: rest }]);
  // Two in a row: the second follows without the question in between.
  const two = nextSlots([...fixed, { ...entry('club', 54 * H), startsAt: 51 * H, dayFrom: 30 * H, day: 'Samstag' }], labels, rest, H, 8 * H);
  assert.equal(at(two, 51 * H)?.title, 'club');
});

test('expire: a card that can go stale ends by itself, wherever the timeline shows it', () => {
  const labels = { today: 'Heute', ask: 'Wie war’s?', askKicker: 'Gestern' };
  const rest: Card = { label: 'Gemerkt', title: 'saved', url: '/e/x' };
  const fixed = [{ ...entry('quiz', 50 * H), startsAt: 44 * H, dayFrom: 30 * H, day: 'Samstag' }];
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
  const quiet: Card = { title: 'Noch niemand unterwegs', quiet: true, url: '/crew' };
  const labels = { out: 'unterwegs', and: 'und', icon: 'group', place: 'place', quiet };
  const out = [{ name: 'Lena', face: 'l.png', title: 'Quiz', line: '20:00' }, { name: 'Max' }];
  const plans = [{ title: 'Konzert', time: 'Fr., 20:00', line: 'Lena', startsAt: 40 * H, faces: ['l.png'] }];
  const slots = crewSlots(out, plans, labels, 0, 0, 10 * H);
  // Several: the count, the names, the pictures there are, and a row each.
  assert.deepEqual(at(slots, 0), {
    labelIcon: 'group',
    big: '2',
    bigNote: 'unterwegs',
    title: '',
    line: 'Lena und Max',
    faces: ['l.png'],
    facesMore: undefined,
    people: [{ faces: ['l.png'], name: 'Lena', line: 'Quiz · 20:00' }, { faces: [], name: 'Max', line: 'unterwegs' }],
    url: '/crew',
  });
  assert.equal(at(slots, CREW_FRESH_MS - 1)?.big, '2');
  assert.deepEqual(at(slots, CREW_FRESH_MS), { title: 'Konzert', time: 'Fr., 20:00', line: 'Lena', faces: ['l.png'], url: '/crew' });
  assert.deepEqual(at(slots, 41 * H), quiet);
  // Heard too long ago (a late push): nothing is claimed.
  assert.equal(at(crewSlots(out, [], labels, 0, H, 10 * H), H)?.title, quiet.title);
  // The night ends before the 30 minutes do.
  assert.equal(at(crewSlots(out, [], labels, 0, 0, 10 * MIN), 10 * MIN)?.title, quiet.title);
  // One person: their name, and where if they said.
  assert.deepEqual(at(crewSlots([{ name: 'Lena' }], [], labels, 0, 0, H), 0), { title: 'Lena', line: 'unterwegs', lineIcon: undefined, faces: [], url: '/crew' });
  assert.deepEqual(at(crewSlots([out[0]], [], labels, 0, 0, H), 0), { title: 'Lena', line: 'Quiz · 20:00', lineIcon: 'place', faces: ['l.png'], url: '/crew' });
  // Six out, four said where: three pictures and "+3"; two rows of their own, the other four share the third.
  const six = ['A', 'B', 'C', 'D', 'E', 'F'].map((name, i) => ({ name, face: `${name}.png`, title: i < 4 ? 'Quiz' : undefined }));
  const many = at(crewSlots(six, [], labels, 0, 0, H), 0);
  assert.deepEqual([many?.faces, many?.facesMore, many?.people?.map((p) => p.name)], [['A.png', 'B.png', 'C.png'], 3, ['A', 'B', 'C, D +2']]);
  assert.equal(names(['A', 'B', 'C', 'D'], 'und'), 'A, B +2');
});

test('crew on Android: "nobody out tonight" ends with the night, also after a plan days later', () => {
  const quiet: Card = { title: 'Noch niemand unterwegs', quiet: true, url: '/crew' };
  const neutral: Card = { title: 'Deine Crew', url: '/crew' };
  const labels = { out: 'unterwegs', and: 'und', quiet };
  // Opened with nobody out: quiet tonight, nothing about tonight two days on.
  const calm = expire(crewSlots([], [], labels, 0, 0, 10 * H), quiet, 10 * H, neutral);
  assert.deepEqual([at(calm, 9 * H), at(calm, 10 * H), at(calm, 51 * H)], [quiet, neutral, neutral]);
  // Someone out and a plan on Wednesday: the claim, the plan (true until it starts), then neutral, never "nobody out".
  const plans = [{ title: 'Konzert', time: 'Mi., 20:00', line: 'Lena', startsAt: 40 * H }];
  const busy = expire(crewSlots([{ name: 'Lena' }], plans, labels, 0, 0, 10 * H), quiet, 10 * H, neutral);
  assert.deepEqual([at(busy, 0)?.title, at(busy, H)?.title, at(busy, 39 * H)?.title, at(busy, 41 * H)], ['Lena', 'Konzert', 'Konzert', neutral]);
});

test('lastStart: the latest option still on', () => {
  assert.equal(lastStart([{ startsAt: 5 }, { startsAt: 9, cancelled: true }, { startsAt: 7 }]), 7);
  assert.equal(lastStart([{ startsAt: 9, cancelled: true }]), undefined);
});
