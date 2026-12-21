import assert from 'node:assert/strict';
import { test } from 'node:test';

import { backedText, postFacts, postTexts, priceLine, swapWord, type PostEvent } from './post.ts';
import { DAY, fromWallClock } from './time.ts';

const TZ = 'Europe/Berlin';
const startsAt = fromWallClock(2027, 1, 13, 20, TZ); // a Wednesday
const quiz: PostEvent = {
  ...{ title: 'Kneipenquiz', startsAt, endsAt: startsAt + 3 * 3_600_000, place: 'Bar Ostwind', categories: ['quiz'], program: [], isFree: false, priceMin: 200, priceMax: 200 },
  ...{ description: 'Sechs Runden, eine davon nur Musik. Teams bis sechs.', deal: { minGroupSize: 4, perk: 'Runde Kurze aufs Haus' } },
};
const facts = postFacts(quiz, startsAt - 2 * DAY);
const ok = (text: string) => backedText(text, facts);

test('backedText: what the event says, in words or digits', () => {
  assert.ok(ok('Mittwoch, 20:00: Kneipenquiz. Sechs Runden, eine davon nur Musik. Teams bis 6.'));
  assert.ok(ok('Mittwoch um 20 Uhr. Zu viert geht die erste Runde Kurze auf uns.'));
  assert.ok(ok('Am 13. Januar bis 23:00.'));
});

test('backedText: a number, time, day or price the event does not have', () => {
  for (const text of ['Mittwoch, 19:00: Quiz.', 'Mittwoch, 20:30.', 'Ab 21 Uhr.', 'Fünf Runden.', 'Zu dritt eine Runde aufs Haus.', 'Donnerstag ist Quiz.', 'Am 14. Januar.', 'Im Februar.', '2 € pro Person.', 'Der Eintritt ist kostenlos.', 'Heute ist Quiz.', 'Kommt morgen.', 'Mehr auf www.bar.de'])
    assert.equal(ok(text), false, text);
});

test('postTexts: all three or none', () => {
  const good = { post: 'Mittwoch, 20:00: Kneipenquiz. Teams bis sechs.', story: 'Eine Runde nur Musik.', whatsapp: 'Mittwoch ist Kneipenquiz bei uns.' };
  assert.deepEqual(postTexts(good, facts), good);
  assert.equal(postTexts({ ...good, story: 'Sieben Runden.' }, facts), null);
  assert.equal(postTexts({ ...good, whatsapp: '' }, facts), null);
});

test('postFacts: the price is not told, the date only counts when it is far', () => {
  assert.ok(!facts.includes('€'));
  assert.ok(facts.includes('the weekday is enough'));
  assert.ok(postFacts(quiz, startsAt - 20 * DAY).includes('name the date too'));
});

test('priceLine', () => {
  assert.equal(priceLine(quiz)?.replace(/\s/g, ' '), 'Eintritt 2 €.');
  assert.equal(priceLine({ isFree: false, priceMin: 500, priceMax: 800 })?.replace(/\s/g, ' '), 'Eintritt 5–8 €.');
  assert.equal(priceLine({ isFree: true }), 'Kostet nichts.');
  assert.equal(priceLine({ isFree: false }), null);
});

test('swapWord: never behind an article', () => {
  const w = { was: 'Kneipenquiz', now: 'Quizabend' };
  assert.equal(swapWord('Mittwoch, 20:00: Kneipenquiz. Teams bis sechs.', w), 'Mittwoch, 20:00: Quizabend. Teams bis sechs.');
  assert.equal(swapWord('Das Kneipenquiz geht los.', w), 'Das Kneipenquiz geht los.');
});
