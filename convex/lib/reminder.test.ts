/// <reference types="node" />
// Run: node --test convex/lib/reminder.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  changeCopy,
  changeOf,
  cleanupAt,
  decide,
  dueAtStart,
  goCopy,
  movedTimes,
  liveActivityPayload,
  nextStep,
  reminderCopy,
  remindAt,
  stepTimes,
  shortStop,
  toHeimwegState,
} from './reminder.ts';
import type { Connection, HomeAnswer } from './transit.ts';

const TZ = 'Europe/Berlin';
const at = (s: string) => Date.parse(`2026-11-${s}+01:00`);
const MIN = 60_000;
const AFTER = at('27T22:00:00'); // Friday, event ends 22:00

const conn = (dep: string, o: Partial<Connection> = {}): Connection => ({
  departs: at(dep),
  arrives: at(dep) + 40 * MIN,
  stop: 'Bf Mitte',
  walkMin: 14,
  changes: 1,
  lines: ['C13', 'RB30'],
  live: false,
  ...o,
});
const last = (dep: string, o: Partial<Connection> = {}): HomeAnswer => ({ kind: 'last', last: conn(dep, o) });
const gone: HomeAnswer = { kind: 'gone', first: conn('28T05:12:00', { stop: 'Zentralhaltestelle', walkMin: 3 }) };

test('remindAt: 30 min before leaving, then 10, then none; only for a last connection', () => {
  const a = last('27T23:35:00'); // leave 23:21
  assert.equal(remindAt(a, at('27T22:00:00')), at('27T22:51:00'));
  assert.equal(remindAt(a, at('27T23:00:00')), at('27T23:11:00'));
  assert.equal(remindAt(a, at('27T23:15:00')), null);
  assert.equal(remindAt(gone, at('27T22:00:00')), null);
});

test('stepTimes: afternoon, then 60/30/10 min before leaving (departure minus walk), the moment to go, end after departure', () => {
  const steps = stepTimes(last('27T23:35:00'), AFTER, TZ); // leave 23:21
  assert.deepEqual(
    steps.map((s) => [s.step, new Date(s.at).toISOString()]),
    [
      ['afternoon', '2026-11-27T14:00:00.000Z'],
      ['m60', '2026-11-27T21:21:00.000Z'],
      ['m30', '2026-11-27T21:51:00.000Z'],
      ['m10', '2026-11-27T22:11:00.000Z'],
      ['go', '2026-11-27T22:21:00.000Z'],
      ['end', '2026-11-27T22:37:00.000Z'],
    ],
  );
});

test('stepTimes: event after midnight belongs to the evening before; no last connection = only afternoon, m60, end', () => {
  const steps = stepTimes({ kind: 'unknown' }, at('28T01:00:00'), TZ);
  assert.deepEqual(steps.map((s) => s.step), ['afternoon', 'm60', 'end']);
  assert.equal(steps[0].at, at('27T15:00:00'));
  // A connection before 16:00 makes the afternoon check pointless.
  assert.ok(!stepTimes(last('27T15:30:00', { walkMin: 0 }), at('27T15:00:00'), TZ).some((s) => s.step === 'afternoon'));
});

test('stepTimes uses Berlin time across DST', () => {
  const summer = Date.parse('2027-07-02T22:00:00+02:00');
  assert.equal(stepTimes({ kind: 'unknown' }, summer, TZ)[0].at, Date.parse('2027-07-02T15:00:00+02:00'));
});

test('nextStep: next undone step; overdue ones collapse into the latest', () => {
  const a = last('27T23:35:00');
  assert.deepEqual(nextStep(a, AFTER, TZ, at('27T12:00:00'), []), { step: 'afternoon', at: at('27T15:00:00'), skip: [] });
  assert.deepEqual(nextStep(a, AFTER, TZ, at('27T16:00:00'), ['afternoon']), { step: 'm60', at: at('27T22:21:00'), skip: [] });
  // Departure moved 25 min earlier at the m60 check: m30 is now overdue, m10 is not.
  const now = at('27T22:30:00');
  assert.deepEqual(nextStep(last('27T23:10:00'), AFTER, TZ, now, ['afternoon', 'm60']), { step: 'm30', at: now, skip: [] });
  // Both overdue: run m10 now, skip m30.
  assert.deepEqual(nextStep(last('27T22:50:00'), AFTER, TZ, now, ['afternoon', 'm60']), { step: 'm10', at: now, skip: ['m30'] });
  assert.equal(nextStep(a, AFTER, TZ, now, ['afternoon', 'm60', 'm30', 'm10', 'go', 'end']), null);
  // `moved` (the event changed) is never on the schedule.
  assert.ok(!stepTimes(a, AFTER, TZ).some((s) => s.step === 'moved'));
});

test('dueAtStart: a late opt-in skips what is due, never the end', () => {
  assert.deepEqual(dueAtStart(last('27T23:35:00'), AFTER, TZ, at('27T22:55:00')), ['afternoon', 'm60', 'm30']);
  assert.deepEqual(dueAtStart(last('27T23:35:00'), AFTER, TZ, at('27T10:00:00')), []);
});

test('cleanupAt: three hours after the night or the event, whichever is later', () => {
  assert.equal(cleanupAt(AFTER, at('28T03:00:00')), at('28T06:00:00'));
  assert.equal(cleanupAt(at('28T04:00:00'), at('28T03:00:00')), at('28T07:00:00'));
});

test('changeOf: only meaningful changes', () => {
  const a = last('27T23:35:00');
  assert.equal(changeOf(a, last('27T23:36:00')), 'none'); // < 2 min
  assert.equal(changeOf(a, last('27T23:37:00')), 'later');
  assert.equal(changeOf(a, last('27T23:20:00')), 'earlier');
  assert.equal(changeOf(a, last('27T23:35:00', { stop: 'Zentralhaltestelle' })), 'stop');
  assert.equal(changeOf(a, gone), 'gone');
  assert.equal(changeOf(gone, a), 'back');
  assert.equal(changeOf(a, { kind: 'unknown' }), 'none'); // failed check: silent
  assert.equal(changeOf({ kind: 'unknown' }, a), 'none');
  assert.equal(changeOf(gone, gone), 'none');
});

test('copy: planned reminder, changes, nothing left', () => {
  const a = last('27T23:35:00');
  assert.deepEqual(reminderCopy(a, 'none', at('27T22:51:00'), TZ), {
    title: 'In 30 Min. los',
    body: 'Letzte Verbindung 23:35 ab Bf Mitte · 14 Min. zu Fuß',
  });
  assert.equal(reminderCopy(a, 'none', at('27T23:20:30'), TZ)?.title, 'Jetzt los');
  assert.equal(reminderCopy(a, 'later', at('27T22:51:00'), TZ)?.body, 'Neue letzte Verbindung: 23:35 ab Bf Mitte · 14 Min. zu Fuß');
  assert.equal(reminderCopy(last('27T23:35:00', { walkMin: 0 }), 'none', at('27T23:05:00'), TZ)?.body, 'Letzte Verbindung 23:35 ab Bf Mitte');
  assert.equal(reminderCopy({ kind: 'walk', walkMin: 20 }, 'none', 0, TZ), null);
  assert.deepEqual(changeCopy('later', last('27T23:50:00'), TZ), {
    title: 'Du hast mehr Zeit',
    body: 'Neue letzte Verbindung: 23:50 ab Bf Mitte · 14 Min. zu Fuß',
  });
  assert.equal(changeCopy('earlier', a, TZ)?.title, 'Früher los als gedacht');
  assert.deepEqual(changeCopy('gone', gone, TZ), {
    title: 'Heute fährt nichts mehr – Taxi?',
    body: 'Erste Verbindung am Morgen: 05:12 ab Zentralhaltestelle',
  });
  assert.equal(changeCopy('back', a, TZ)?.title, 'Doch noch ein Weg heim');
  assert.equal(changeCopy('none', a, TZ), null);
});

test('copy: "Letzte" only for the last one tonight; "Jetzt los" at the moment to leave', () => {
  const a = last('27T23:35:00');
  const open: HomeAnswer = { kind: 'last', last: conn('27T23:35:00'), more: true }; // set for a chosen moment: later ones run
  assert.equal(reminderCopy(open, 'none', at('27T22:51:00'), TZ)?.body, 'Verbindung 23:35 ab Bf Mitte · 14 Min. zu Fuß');
  assert.equal(changeCopy('later', open, TZ)?.body, 'Neue Verbindung: 23:35 ab Bf Mitte · 14 Min. zu Fuß');
  assert.equal(changeCopy('back', open, TZ)?.body, 'Verbindung 23:35 ab Bf Mitte · 14 Min. zu Fuß');
  const leave = at('27T23:21:00');
  assert.deepEqual(goCopy(a, TZ, leave), { title: 'Jetzt los', body: 'Letzte Verbindung 23:35 ab Bf Mitte · 14 Min. zu Fuß' });
  assert.equal(goCopy(gone, TZ, leave), null);
  assert.equal(goCopy({ kind: 'unknown' }, TZ, leave), null);
  // The step runs late (the departure moved earlier and made it overdue): nothing.
  assert.ok(goCopy(a, TZ, leave + 2 * MIN));
  assert.equal(goCopy(a, TZ, leave + 3 * MIN), null);
});

test('"Jetzt los" once: a push at the moment to leave stands for the go step', () => {
  // The 10-minute check finds a connection ten minutes earlier: the planned reminder already reads "Jetzt los".
  const now = at('27T23:11:00');
  const early = decide({ step: 'm10', prev: last('27T23:35:00'), next: last('27T23:25:00'), reminded: false, now, tz: TZ });
  assert.equal(early.push?.title, 'Jetzt los');
  assert.equal(early.go, true);
  // Reminded before: the change push comes at the moment to leave, and go stays quiet too.
  assert.equal(decide({ step: 'm10', prev: last('27T23:35:00'), next: last('27T23:25:00'), reminded: true, now, tz: TZ }).go, true);
  // Ten minutes ahead, or no push: go is still to come.
  assert.equal(decide({ step: 'm10', prev: last('27T23:35:00'), next: last('27T23:35:00'), reminded: false, now, tz: TZ }).go, false);
  assert.equal(decide({ step: 'm10', prev: last('27T23:25:00'), next: last('27T23:25:00'), reminded: true, now, tz: TZ }).go, false);
  // With go marked done, the schedule goes straight to the end.
  assert.equal(nextStep(last('27T23:25:00'), AFTER, TZ, now, ['afternoon', 'm60', 'm30', 'm10', 'go'])?.step, 'end');
});

test('movedTimes: "Zum Ende" follows the new end, a picked time moves with the start, older reminders keep none', () => {
  const end = at('27T23:00:00');
  assert.deepEqual(movedTimes({ after: AFTER, at: AFTER }, end, 30 * MIN), { after: end, at: end });
  assert.deepEqual(movedTimes({ after: AFTER, at: at('27T21:15:00') }, end, 30 * MIN), { after: end, at: at('27T21:45:00') });
  assert.deepEqual(movedTimes({ after: AFTER }, end, 30 * MIN), { after: end, at: undefined });
});

test('decide: one push at most, silent when nothing changed, failed checks keep the old answer', () => {
  const a = last('27T23:35:00');
  const base = { prev: a, reminded: false, now: at('27T22:21:00'), tz: TZ };
  // Nothing changed: no push. The live surface still gets its state at m60 (and m10), so a phone without one can start it.
  assert.deepEqual(decide({ ...base, step: 'm60', next: last('27T23:35:30') }), {
    answer: last('27T23:35:30'), change: 'none', push: null, reminded: false, live: true, go: false,
  });
  assert.equal(decide({ ...base, step: 'afternoon', next: last('27T23:35:30') }).live, false);
  // The event moved: only what changed is said.
  assert.equal(decide({ ...base, step: 'moved', next: last('27T22:35:00') }).push?.title, 'Früher los als gedacht');
  assert.equal(decide({ ...base, step: 'moved', next: a }).push, null);
  const moved = decide({ ...base, step: 'm60', next: last('27T23:50:00') });
  assert.equal(moved.push?.title, 'Du hast mehr Zeit');
  assert.ok(moved.live && !moved.reminded);
  const failed = decide({ ...base, step: 'afternoon', next: { kind: 'unknown' } });
  assert.deepEqual(failed.answer, a);
  assert.equal(failed.push, null);
  const planned = decide({ ...base, step: 'm30', now: at('27T22:51:00'), next: a });
  assert.equal(planned.push?.title, 'In 30 Min. los');
  assert.ok(planned.reminded && !planned.live);
  // Reminder missed at m30 (skipped): m10 carries it, and always updates the live surface.
  const late = decide({ ...base, step: 'm10', now: at('27T23:11:00'), next: a });
  assert.equal(late.push?.title, 'In 10 Min. los');
  assert.ok(late.live);
  assert.equal(decide({ ...base, step: 'm10', reminded: true, next: a }).push, null);
});

test('toHeimwegState and the Live Activity payload', () => {
  const s = toHeimwegState(last('27T23:35:00', { live: true }), false);
  assert.deepEqual(s, {
    departs: at('27T23:35:00'),
    leaveAt: at('27T23:21:00'),
    stop: 'Bf Mitte',
    lines: 'C13 › RB30',
    walkMin: 14,
    status: 'ok',
    live: true,
    final: true,
  });
  assert.equal(toHeimwegState(last('27T23:35:00'), true)?.status, 'changed');
  // The struck time: only on a change, and only when the departure really moved. "Letzte heute" only for the last one.
  assert.equal(toHeimwegState(last('27T23:35:00'), true, at('27T23:20:00'))?.was, at('27T23:20:00'));
  assert.equal(toHeimwegState(last('27T23:35:00'), true, at('27T23:35:00'))?.was, undefined);
  assert.equal(toHeimwegState(last('27T23:35:00'), false, at('27T23:20:00'))?.was, undefined);
  assert.equal(toHeimwegState({ ...last('27T23:35:00'), more: true } as Parameters<typeof toHeimwegState>[0], false)?.final, undefined);
  assert.equal(shortStop('Chemnitz, Brauerei Reichenbrand'), 'Brauerei Reichenbrand');
  assert.equal(shortStop('Bf Mitte'), 'Bf Mitte');
  assert.equal(toHeimwegState(gone, true)?.status, 'gone');
  assert.equal(toHeimwegState({ kind: 'unknown' }, false), null);
  const p = liveActivityPayload(s!, 'end', 1_800_000_000_500, 1_800_000_900_000);
  const cs = { name: 'Heimweg', props: JSON.stringify(s) };
  assert.deepEqual(p, { aps: { timestamp: 1_800_000_000, event: 'end', 'content-state': cs, 'dismissal-date': 1_800_000_900 } });
  const u = liveActivityPayload(s!, 'update', 0).aps;
  assert.ok(!('dismissal-date' in u));
  assert.equal(u['stale-date'], Math.floor(s!.leaveAt / 1000));
});
