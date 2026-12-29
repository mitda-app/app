/// <reference types="node" />
// Run: node --test convex/lib/manage.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canHost, checkCoords, checkDeal, checkEvent, checkPhone, checkPriceLevel, checkPublishAt, checkReason, checkSite, holdBack, newDescription, placeAges, placeChange, placeHears, publishState } from './manage.ts';

const event = { title: ' Quiz  Night ', startsAt: 1000, categories: ['quiz', 'quiz ', ''], isFree: false };
const deal = { title: 'Pitcher', validWeekdays: [5, 1, 5], ageMin: 18, tiers: [{ minGroupSize: 4, perk: 'Pitcher' }] };

test('an event may be at an own place, or at a published one of the same city', () => {
  const me = { _id: 'o', cityId: 'c' };
  const at = (over: object) => ({ _id: 'p', organizerId: 'x', cityId: 'c', status: 'published', ...over });
  assert.equal(canHost(at({ organizerId: 'o', status: 'hidden' }), me), true);
  assert.equal(canHost(at({}), me), true);
  assert.equal(canHost(at({ organizerId: undefined }), me), true);
  assert.equal(canHost(at({ status: 'hidden' }), me), false);
  assert.equal(canHost(at({ status: 'hidden' }), me, 'p'), true);
  assert.equal(canHost(at({ cityId: 'd' }), me, 'p'), false);
});

test('a third party never reaches a place’s followers', () => {
  assert.equal(placeHears('o', 'o', false), true);
  assert.equal(placeHears('o', 'x', false), false);
  assert.equal(placeHears('o', undefined, false), false);
  assert.equal(placeHears('house', 'x', true), true);
  assert.equal(placeHears(undefined, 'x', false), true);
});

test('events: trimmed, free clears prices, limits hold', () => {
  const ok = checkEvent({ ...event, priceMin: 500, priceMax: 900, ticketUrl: 'https://example.com/t' });
  assert.equal(ok.title, 'Quiz Night');
  assert.deepEqual(ok.categories, ['quiz']);
  assert.equal(ok.priceMax, 900);
  assert.equal(checkEvent({ ...event, isFree: true, priceMin: 500 }).priceMin, undefined);
  for (const bad of [
    { title: 'x' },
    { endsAt: 1000 },
    { priceMin: -1 },
    { priceMin: 5.5 },
    { priceMin: 900, priceMax: 500 },
    { ageMin: 100 },
    { ageMin: 17.5 },
    { ageMax: 100 },
    { ageMax: 15.5 },
    { ageMin: 18, ageMax: 17 },
    { ticketUrl: 'javascript:alert(1)' },
    { ticketUrl: 'ftp://example.com' },
  ]) {
    assert.throws(() => checkEvent({ ...event, ...bad }), JSON.stringify(bad));
  }
});

test('a place age lock: sent ends over the stored ones, null clears, Ü30 is fine', () => {
  assert.deepEqual(placeAges({ ageMin: 18 }, {}), {});
  assert.deepEqual(placeAges({ ageMin: 18 }, { ageMax: 40 }), { ageMin: 18, ageMax: 40 });
  assert.deepEqual(placeAges({ ageMin: 18, ageMax: 40 }, { ageMin: null }), { ageMin: undefined, ageMax: 40 });
  assert.deepEqual(placeAges({}, { ageMin: 30 }), { ageMin: 30, ageMax: undefined });
  assert.throws(() => placeAges({ ageMax: 17 }, { ageMin: 18 }));
});

test('deals: weekdays deduped, tiers sorted and checked', () => {
  const ok = checkDeal({
    ...deal,
    validFromTime: '18:00',
    tiers: [
      { minGroupSize: 6, perk: 'Zwei Pitcher', price: 2800, regularPrice: 4400 },
      { minGroupSize: 4, perk: 'Pitcher' },
    ],
  });
  assert.deepEqual(ok.validWeekdays, [1, 5]);
  assert.deepEqual(ok.tiers[0], { minGroupSize: 4, perk: 'Pitcher' });
  assert.equal(ok.tiers[1].regularPrice, 4400);
  const free = checkDeal({ ...deal, titleAlcoholFree: ' Limo-Runde ', tiers: [{ minGroupSize: 4, perk: 'Pitcher', perkAlcoholFree: ' Pitcher  Eistee ' }, { minGroupSize: 6, perk: 'Shots' }] });
  assert.equal(free.titleAlcoholFree, 'Limo-Runde');
  assert.deepEqual(free.tiers, [{ minGroupSize: 4, perk: 'Pitcher', perkAlcoholFree: 'Pitcher Eistee' }, { minGroupSize: 6, perk: 'Shots' }]);
  // No variant title: its perks are dropped.
  assert.deepEqual(checkDeal({ ...deal, tiers: [{ minGroupSize: 4, perk: 'Pitcher', perkAlcoholFree: 'Limo' }] }).tiers, [{ minGroupSize: 4, perk: 'Pitcher' }]);
  const tier = deal.tiers[0];
  for (const bad of [
    { validWeekdays: [0] },
    { validFromTime: '24:00' },
    { validToTime: '9:00' },
    { validFromDate: 2, validToDate: 1 },
    { cap: { count: 0, period: 'day' as const } },
    { perGuest: { count: 51, period: 'week' as const } },
    { finePrint: 'x'.repeat(301) },
    { tiers: [{ minGroupSize: 4, perk: 'Shots', condition: 'x' }] },
    { description: 'x'.repeat(501) },
    { tiers: [] },
    { tiers: Array.from({ length: 7 }, (_, i) => ({ ...tier, minGroupSize: i + 2 })) },
    { tiers: [tier, tier] },
    { tiers: [{ ...tier, minGroupSize: 1 }] },
    { tiers: [{ ...tier, perk: 'x' }] },
    { tiers: [{ ...tier, price: 1500, regularPrice: 1500 }] },
    { ageMin: 17 },
    { titleAlcoholFree: 'Limo-Runde' },
    { titleAlcoholFree: 'L', tiers: [{ ...tier, perkAlcoholFree: 'Limo' }] },
    { titleAlcoholFree: 'Limo-Runde', tiers: [{ ...tier, perkAlcoholFree: 'L' }] },
    { ageMin: undefined, titleAlcoholFree: 'Limo-Runde', tiers: [{ ...tier, perkAlcoholFree: 'Limo' }] },
  ]) {
    assert.throws(() => checkDeal({ ...deal, ...bad }), JSON.stringify(bad));
  }
});

test('deals: a text stronger than the alcohol answer needs the venue to stand by it', () => {
  const nachos = { ...deal, title: 'Nacho-Runde', description: undefined, ageMin: undefined, tiers: [{ minGroupSize: 4, perk: '1 Runde Shots' }] };
  const unclear = (e: { data?: unknown }) => e.data === 'alcohol unclear';
  assert.throws(() => checkDeal(nachos), unclear);
  assert.throws(() => checkDeal({ ...nachos, ageMin: 16 }), unclear);
  assert.equal(checkDeal({ ...nachos, ageMin: 18 }).ageMin, 18);
  const sure = checkDeal({ ...nachos, tiers: [{ minGroupSize: 4, perk: 'Nur kurze Zeit: Nachos' }], ageSure: true });
  assert.equal(sure.ageMin, undefined);
  assert.ok(!('ageSure' in sure)); // asked, not stored
});

test('publishing: admins and trusted venues go live, the rest waits', () => {
  const live = { status: 'published', review: undefined };
  const waits = { status: 'draft', review: 'pending' };
  assert.deepEqual(publishState({ asAdmin: false, needsReview: true }, undefined, 'published'), waits);
  assert.deepEqual(publishState({ asAdmin: false, needsReview: false }, undefined, 'published'), live);
  assert.deepEqual(publishState({ asAdmin: true, needsReview: false }, 'rejected', 'published'), live);
  // A rejected or still pending item of a now-trusted venue goes back to the queue, not live.
  assert.deepEqual(publishState({ asAdmin: false, needsReview: false }, 'rejected', 'published'), waits);
  assert.deepEqual(publishState({ asAdmin: false, needsReview: false }, 'pending', 'published'), waits);
});

test('places and reasons: coordinates on the globe, price level 1-3, reason trimmed and bounded', () => {
  checkCoords(50.83, 12.92);
  checkCoords(undefined, undefined);
  assert.throws(() => checkCoords(91, 0));
  assert.throws(() => checkCoords(0, NaN));
  assert.equal(checkPriceLevel(3), 3);
  assert.equal(checkPriceLevel(0), 0); // none: a park
  assert.throws(() => checkPriceLevel(4));
  assert.equal(checkReason('  Preis fehlt '), 'Preis fehlt');
  assert.equal(checkReason('  '), undefined);
  assert.throws(() => checkReason('x'.repeat(301)));
});

test('programme: sorted, trimmed, inside the event', () => {
  const H = 3_600_000;
  const fest = { ...event, startsAt: 100 * H, endsAt: 150 * H };
  const ok = checkEvent({ ...fest, program: [{ title: ' Headliner ', startsAt: 121 * H, endsAt: 123 * H, stage: ' Hauptbühne ' }, { title: 'Opener', startsAt: 101 * H }] });
  assert.deepEqual(ok.program, [{ title: 'Opener', startsAt: 101 * H }, { title: 'Headliner', startsAt: 121 * H, endsAt: 123 * H, stage: 'Hauptbühne' }]);
  assert.equal(checkEvent({ ...fest, program: [] }).program, undefined);
  // Without an end the acts fit into its assumed length (EVENT_MS, 2 h).
  assert.equal(checkEvent({ ...event, startsAt: 100 * H, program: [{ title: 'Late', startsAt: 101 * H }] }).program?.length, 1);
  assert.throws(() => checkEvent({ ...event, startsAt: 100 * H, program: [{ title: 'Too late', startsAt: 102 * H }] }));
  for (const bad of [
    [{ title: '', startsAt: 101 * H }],
    [{ title: 'Early', startsAt: 99 * H }],
    [{ title: 'After', startsAt: 150 * H }],
    [{ title: 'Backwards', startsAt: 101 * H, endsAt: 101 * H }],
    [{ title: 'Stage', startsAt: 101 * H, stage: 'x'.repeat(41) }],
    Array.from({ length: 151 }, () => ({ title: 'Act', startsAt: 101 * H })),
  ]) {
    assert.throws(() => checkEvent({ ...fest, program: bad }), JSON.stringify(bad).slice(0, 80));
  }
});

test('site: radius bounded, entrances near the site, empty clears', () => {
  const pin = { lat: 50.83, lng: 12.92 };
  const north = (m: number) => ({ lat: pin.lat + m / 111_195, lng: pin.lng });
  assert.deepEqual(checkSite(pin, undefined, undefined), { radiusM: undefined, entrances: undefined });
  assert.deepEqual(checkSite(pin, 0, []), { radiusM: undefined, entrances: undefined });
  assert.deepEqual(checkSite(pin, 300.4, [{ name: ' Nord ', ...north(700) }, north(-300)]), { radiusM: 300, entrances: [{ name: 'Nord', ...north(700) }, north(-300)] });
  assert.throws(() => checkSite(pin, -1, undefined));
  assert.throws(() => checkSite(pin, 3001, undefined));
  assert.throws(() => checkSite(pin, Number.NaN, undefined));
  assert.throws(() => checkSite(pin, 300, [north(900)])); // more than 500 m outside
  assert.throws(() => checkSite(pin, 300, [{ name: 'x'.repeat(41), ...north(10) }]));
  assert.throws(() => checkSite(pin, 300, [{ lat: 91, lng: 0 }]));
  assert.throws(() => checkSite(pin, 300, Array.from({ length: 13 }, () => north(10))));
});

test('description: only when sent, blank clears, a new text is a change', () => {
  const ev = { title: 'Quiz', startsAt: 0, categories: [], isFree: true };
  assert.ok(!('description' in checkEvent(ev)));
  assert.equal(checkEvent({ ...ev, description: '  Komm  vorbei. ' }).description, 'Komm vorbei.');
  const cleared = checkEvent({ ...ev, description: '  ' });
  assert.ok('description' in cleared && cleared.description === undefined);
  assert.throws(() => checkEvent({ ...ev, description: 'Mehr auf www.example.de' }), /description link/);
  assert.ok(newDescription({ description: 'a' }, { description: 'b' }));
  assert.ok(newDescription({ description: 'a' }, { description: undefined }));
  assert.ok(!newDescription({ description: 'a' }, { description: 'a' }));
  assert.ok(!newDescription({ description: 'a' }, {}));
  assert.ok(!newDescription({}, { description: undefined }));
});

test('place change: each part replaces what waited for it', () => {
  const live = { name: 'Bar', address: 'Weg 1' };
  assert.equal(placeChange(live, undefined, {}), undefined);
  assert.deepEqual(placeChange(live, undefined, { description: 'Neu' }), { name: 'Bar', address: 'Weg 1', description: 'Neu' });
  // a new name keeps the waiting text, a new text keeps the waiting name
  assert.deepEqual(placeChange(live, { name: 'Bar', address: 'Weg 1', description: 'Neu' }, { name: 'Bar 2', address: 'Weg 1' }), { name: 'Bar 2', address: 'Weg 1', description: 'Neu' });
  assert.deepEqual(placeChange(live, { name: 'Bar 2', address: 'Weg 1' }, { description: 'Neu' }), { name: 'Bar 2', address: 'Weg 1', description: 'Neu' });
  // the text went live: only the identity still waits, or nothing
  assert.deepEqual(placeChange(live, { name: 'Bar 2', address: 'Weg 1', description: 'Neu' }, { description: null }), { name: 'Bar 2', address: 'Weg 1' });
  assert.equal(placeChange(live, { name: 'Bar', address: 'Weg 1', description: 'Neu' }, { description: null }), undefined);
  // an admin's identity edit (live = the new values) settles the waiting identity
  assert.deepEqual(placeChange({ name: 'Bar 3', address: 'Weg 2' }, { name: 'Bar 2', address: 'Weg 1', description: 'Neu' }, { name: 'Bar 3', address: 'Weg 2' }), { name: 'Bar 3', address: 'Weg 2', description: 'Neu' });
});

test('a phone number is stored as tel: takes it', () => {
  assert.equal(checkPhone(' +49 371 / 123-45 '), '+4937112345');
  assert.equal(checkPhone('(0371) 12 34 56'), '0371123456');
  assert.equal(checkPhone('  '), undefined);
  for (const bad of ['12345', 'ruf an', '+49 371 12 34x', '0371+123456', '1'.repeat(16)]) assert.throws(() => checkPhone(bad), /bad phone/);
});

test('publish later: a moment ahead waits as a draft, a passed one is now, one after the start is refused', () => {
  const now = 1_000_000;
  assert.equal(checkPublishAt(undefined, now, undefined), undefined);
  assert.equal(checkPublishAt(now, now, undefined), undefined);
  assert.equal(checkPublishAt(now + 5, now, now + 10), now + 5);
  assert.throws(() => checkPublishAt(now + 10, now, now + 10), /bad publish time/);
  assert.throws(() => checkPublishAt(now + 400 * 86_400_000, now, undefined), /bad publish time/);
  assert.deepEqual(holdBack({ status: 'published', review: undefined }, now + 5), { status: 'draft', review: undefined });
  assert.deepEqual(holdBack({ status: 'active', review: undefined }, undefined), { status: 'active', review: undefined });
  // In review it stays in review: the approval decides whether it waits.
  assert.deepEqual(holdBack({ status: 'draft', review: 'pending' }, now + 5), { status: 'draft', review: 'pending' });
});
