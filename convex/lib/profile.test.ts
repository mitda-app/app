import assert from 'node:assert/strict';
import { test } from 'node:test';

import { learnWord, leftAlone, linesOf, quietDay, sentenceOf, weekly, wordKey, type Kept } from './profile.ts';
import { DAY, fromWallClock } from './time.ts';

const TZ = 'Europe/Berlin';
const today = '2026-12-21'; // a Monday
const dayAgo = (n: number) => new Date(Date.parse(today) - n * DAY).toISOString().slice(0, 10);
/** `perDay`: what each weekday (Mon first) brings, every week for `weeks` weeks. */
const counted = (perDay: number[], weeks = 8) => Array.from({ length: weeks * 7 }, (_, i) => dayAgo(i + 1)).map((day) => ({ day, count: perDay[(new Date(day).getUTCDay() + 6) % 7] }));
const open = [false, true, true, true, true, true, false];

test('quietDay: the open day clearly below the others, closed days never', () => {
  const q = quietDay(counted([0, 1, 4, 5, 8, 7, 0]), open, dayAgo(60), today);
  assert.equal(q?.weekday, 2);
  assert.deepEqual(q?.bars, [0, 13, 50, 63, 100, 88, 0]);
});

test('quietDay: nothing without eight weeks, enough counted, or a day that stands out', () => {
  const rows = counted([0, 1, 4, 5, 8, 7, 0]);
  assert.equal(quietDay(rows, open, dayAgo(30), today), null);
  assert.equal(quietDay(rows, open, null, today), null);
  assert.equal(quietDay(counted([0, 0, 1, 1, 1, 1, 0]), open, dayAgo(60), today), null); // 32 in eight weeks
  assert.equal(quietDay(counted([0, 4, 5, 5, 8, 7, 0]), open, dayAgo(60), today), null);
  assert.equal(quietDay(rows, [false, true, true, false, false, false, false], dayAgo(60), today), null);
});

test('weekly: four weeks in a row, this week’s may still be ahead', () => {
  const now = fromWallClock(2026, 12, 21, 12, TZ);
  const wed = (weeksAgo: number) => ({ title: 'Kneipenquiz', startsAt: fromWallClock(2026, 12, 16 - weeksAgo * 7, 20, TZ) });
  const [line] = weekly([0, 1, 2, 3, 4].map(wed), now, TZ);
  assert.equal(line.key, 'week:3:kneipenquiz');
  assert.equal(line.since, wed(4).startsAt);
  assert.deepEqual(weekly([0, 1, 3, 4, 5].map(wed), now, TZ), []); // a week was left out
  assert.deepEqual(weekly([1, 2, 3, 4].map(wed), now, TZ), []); // it stopped
});

test('linesOf: a stored line takes the place of the found one, a thrown out one stays away', () => {
  const found = [{ key: 'week:3:quiz', title: 'Quiz', since: 0 }, { key: 'quiet:2' }];
  const kept: Kept[] = [
    { key: 'voice:knapp', text: '…', own: false, deleted: false },
    { key: 'quiet:2', text: 'Dienstags ist Stammtisch.', own: true, deleted: false },
  ];
  assert.deepEqual(linesOf(found, kept).map((l) => [l.key, l.text]), [['voice:knapp', undefined], ['week:3:quiz', undefined], ['quiet:2', 'Dienstags ist Stammtisch.']]);
  assert.deepEqual(linesOf(found, [{ key: 'quiet:2', text: '', own: true, deleted: true }]).map((l) => l.key), ['week:3:quiz']);
  assert.equal(leftAlone(kept, 2), true);
  assert.equal(leftAlone(kept, 3), false);
});

test('linesOf: at most five, their own words never cut', () => {
  const word = (n: number) => ({ key: `word:Alt${n}>Neu${n}`, text: '', own: false, deleted: false });
  const lines = linesOf([{ key: 'quiet:2' }], [...[1, 2, 3, 4, 5].map(word), { key: 'size:6', text: 'Wir sind groß.', own: true, deleted: false }]);
  assert.equal(lines.length, 5);
  assert.ok(lines.some((l) => l.key === 'size:6'));
  assert.ok(lines.some((l) => l.key === 'quiet:2'));
});

test('learnWord: one name for another, never a rewrite', () => {
  const was = 'Mittwoch, 20:00: Kneipenquiz. Sechs Runden, Teams bis sechs.';
  assert.deepEqual(learnWord(was, was.replace('Kneipenquiz', 'Quizabend')), { was: 'Kneipenquiz', now: 'Quizabend' });
  assert.equal(learnWord(was, 'Mittwoch ist Quiz.'), null);
  assert.equal(learnWord(was, was.replace('20:00', '21:00')), null);
  assert.equal(learnWord(was, was), null);
  assert.equal(sentenceOf(wordKey({ was: 'Kneipenquiz', now: 'Quizabend' })), 'Sagt „Quizabend“, nie „Kneipenquiz“.');
});
