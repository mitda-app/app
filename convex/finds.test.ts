/// <reference types="node" />
// Run: node --test convex/finds.test.ts
// The answer to each of the inbox's questions about a find (finds.ts `decide`), run as it is against a small database in
// memory: what a yes and a no leave of the find, the event or place, the pictures and the log.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getFunctionName } from 'convex/server';

import { bundle, world as database } from '../scripts/lib/convex-fake.mjs';

const DAY = 86_400_000;
type Row = Record<string, any>;
const fns: Row = await bundle("export { decide } from './finds'");

const soon = Math.ceil((Date.now() + 3 * DAY) / 60_000) * 60_000;
const spot = (over: Row = {}) => ({ key: 'g:1', name: 'Zum Anker', lat: 50.83, lng: 12.92, address: 'Neumarkt 2, 09111 Stadt', category: 'bar', ...over });

/** An admin, a city, a source (`from`) and what it asks (`find`; its events and places by `ids`). */
async function setup(from: Row | null, find: (ids: Record<'event' | 'other' | 'place' | 'near', string>) => Row, over: { event?: Row; other?: Row } = {}) {
  const { db, of } = database();
  const jobs: string[] = [];
  const gone: string[] = [];
  const cityId = await db.insert('cities', { slug: 'x', timezone: 'Europe/Berlin' });
  const me = await db.insert('users', { name: 'Ada', isAdmin: true });
  const house = await db.insert('organizers', { cityId, name: 'mitda Redaktion', isHouse: true, status: 'active' });
  const place = (name: string, more: Row = {}) =>
    db.insert('places', { cityId, organizerId: house, name, address: 'Neumarkt 2', lat: 50.83, lng: 12.92, categories: ['bar'], tags: [], status: 'published', verifiedAt: 1, websiteAt: 1, ...more });
  const event = (title: string, more: Row = {}) =>
    db.insert('events', { cityId, organizerId: house, title, startsAt: soon, categories: ['music'], setting: 'indoor', isFree: false, source: 'Weltecho', status: 'published', verifiedAt: 1, ...more });
  const ids = { place: await place('Weltecho'), near: await place('Anker', { lat: 50.84 }), event: '', other: '' };
  ids.event = await event('Nachtschicht', { placeId: ids.place, ...over.event });
  ids.other = await event('Nachtschicht Spezial', { placeId: ids.place, source: 'manual', ...over.other });
  const sourceId = from && (await db.insert('sources', { cityId, kind: 'web', name: 'Weltecho', url: 'https://weltecho.example/', categories: ['music'], active: true, auto: false, fails: 0, ...from }));
  const findId = await db.insert('finds', { cityId, seenAt: 1, askedAt: 1, ...(sourceId && { sourceId, key: 'k' }), ...find(ids) });
  const run = async (_: number, ref: any) => void jobs.push(getFunctionName(ref));
  const ctx = { db, me, scheduler: { runAfter: run, runAt: run }, storage: { delete: async (id: string) => void gone.push(id) } };
  const row = (id: string) => of(id.split('_')[0]).find((r) => r._id === id)!;
  return { of, ids, jobs, gone, row, find: () => row(findId), log: () => of('auditLog').at(-1)!, decide: (yes: boolean, more: Row = {}) => fns.decide._handler(ctx, { findId, yes, ...more }) };
}
const fact = (over: Row = {}) => ({ key: 'k', title: 'Nachtschicht', startsAt: soon, ...over });
/** Answered: no question is open, and `quiet` as said. */
const settled = (f: Row, quiet?: true) => assert.deepEqual([f.ask, f.askedAt, f.quiet], [undefined, undefined, quiet]);

test('change: a yes shows what the source says, a no keeps ours; either way it is settled until the source says something new', async () => {
  const says = fact({ startsAt: soon + 2 * 3_600_000 });
  const ask = (ids: Row) => ({ ask: 'change', eventId: ids.event, fact: says });
  const yes = await setup({ reader: 'llm' }, ask);
  await yes.decide(true);
  assert.equal(yes.row(yes.ids.event).startsAt, says.startsAt);
  assert.deepEqual(yes.of('aiCorrections').map((c) => [c.task, c.fields[0].field, c.changed]), [['listing', 'startsAt', false]]);
  settled(yes.find());
  assert.deepEqual(yes.find().settled, says);
  assert.deepEqual([yes.log().action, yes.log().target, yes.log().detail], ['admin.find.change.yes', yes.ids.event, 'Nachtschicht']);

  const no = await setup({ reader: 'llm' }, ask);
  await no.decide(false);
  assert.equal(no.row(no.ids.event).startsAt, soon);
  assert.equal(no.of('aiCorrections')[0].changed, true); // the model read it wrongly
  settled(no.find());
  assert.deepEqual(no.find().settled, says);

  const binned = await setup({}, ask, { event: { binnedAt: 1 } });
  await binned.decide(true);
  assert.equal(binned.row(binned.ids.event).startsAt, soon);
});

test('change: a place OpenStreetMap renamed takes its name and address from there', async () => {
  const ask = (ids: Row) => ({ ask: 'change', placeId: ids.place, spot: spot() });
  const yes = await setup({ kind: 'osm' }, ask);
  await yes.decide(true);
  assert.deepEqual([yes.row(yes.ids.place).name, yes.row(yes.ids.place).address], ['Zum Anker', 'Neumarkt 2, 09111 Stadt']);
  settled(yes.find());
  const no = await setup({ kind: 'osm' }, ask);
  await no.decide(false);
  assert.equal(no.row(no.ids.place).name, 'Weltecho');
});

test('gone: a yes cancels the event or hides the place, a no keeps it for good', async () => {
  const event = (ids: Row) => ({ ask: 'gone', eventId: ids.event, fact: fact() });
  const yes = await setup({ reader: 'llm' }, event);
  await yes.decide(true);
  assert.equal(yes.row(yes.ids.event).status, 'cancelled');
  assert.deepEqual(yes.of('aiCorrections')[0].fields, [{ field: 'gone', was: 'gone', now: 'gone' }]);
  settled(yes.find());
  const no = await setup({ reader: 'llm' }, event);
  await no.decide(false);
  assert.equal(no.row(no.ids.event).status, 'published');
  assert.deepEqual(no.of('aiCorrections')[0].fields, [{ field: 'gone', was: 'gone', now: 'on' }]);
  settled(no.find(), true);

  const place = await setup({ kind: 'maps' }, (ids) => ({ ask: 'gone', placeId: ids.place, spot: spot({ closed: true }) }));
  await place.decide(true);
  assert.equal(place.row(place.ids.place).status, 'hidden');
  assert.equal(place.log().target, place.ids.place);
});

test('new: a yes lists the place with the card\'s corrections, its website\'s facts and picture, and starts the note', async () => {
  const site = { of: 'https://anker.example/', at: 5, url: 'https://anker.example/', asked: true, image: { url: 'https://anker.example/a.jpg', storageId: 'site' } };
  const ask = () => ({ ask: 'new', spot: spot({ website: 'https://old.example/' }), fit: { at: 1, name: 'Anker Bar' }, fix: { website: 'https://anker.example/', phone: '+49 371 1' }, site });
  const yes = await setup({ kind: 'maps' }, ask);
  await yes.decide(true, { note: 'Hat einen Biergarten.' });
  const place = yes.row(yes.find().placeId);
  assert.deepEqual([place.name, place.status, place.website, place.phone, place.imageCopyId, place.websiteAt > 1], ['Anker Bar', 'published', 'https://anker.example/', '+493711', 'site', true]);
  assert.deepEqual([place.origins.website, place.origins.phone], ['admin', 'admin']);
  assert.deepEqual([yes.gone, yes.find().site, yes.find().note.text], [[], undefined, 'Hat einen Biergarten.']);
  assert.ok(yes.jobs.includes('placeNote:run'));
  assert.equal(yes.log().target, place._id);
  settled(yes.find());

  const no = await setup({ kind: 'maps' }, ask);
  await no.decide(false, { note: 'nie' });
  assert.deepEqual([no.of('places').length, no.find().placeId, no.find().note, no.gone], [2, undefined, undefined, ['site']]);
  assert.deepEqual(no.of('aiCorrections')[0].fields, [{ field: 'place', was: 'new', now: 'refused' }]);
  settled(no.find(), true);
});

test('new: the photos not picked go, the picked one stays', async () => {
  const photo = (n: number) => ({ url: `https://p.example/${n}`, creator: 'M', pageUrl: 'https://p.example', storageId: `p${n}` });
  const w = await setup({ kind: 'maps' }, () => ({ ask: 'new', spot: spot({ image: photo(2), photos: [photo(1), photo(2), photo(3)] }) }));
  await w.decide(true);
  assert.deepEqual(w.gone, ['p1', 'p3']);
  assert.deepEqual([w.find().spot.photos, w.find().spot.image.storageId, w.row(w.find().placeId).imageCopyId], [undefined, 'p2', 'p2']);
});

test('duplicate, a source\'s event: a yes watches ours, a no makes a new one, live only where the source may publish', async () => {
  const ask = (ids: Row) => ({ ask: 'duplicate', otherEventId: ids.other, fact: fact({ venue: 'Weltecho', priceMin: 800, description: 'Kurz gesagt.' }) });
  const yes = await setup({}, ask);
  await yes.decide(true);
  assert.deepEqual([yes.find().eventId, yes.find().otherEventId, yes.of('events').length, yes.log().target], [yes.ids.other, undefined, 2, yes.ids.other]);
  assert.deepEqual(yes.of('aiCorrections').map((c) => [c.task, c.fields[0].now]), [['duplicates', 'same']]);

  const no = await setup({}, ask);
  await no.decide(false, { description: 'Mein Text.' });
  const made = no.row(no.find().eventId);
  assert.deepEqual([made.status, made.review, made.placeId, made.description, made.origins.description], ['draft', 'pending', no.ids.place, 'Mein Text.', 'admin']);
  assert.deepEqual(no.of('aiCorrections').map((c) => [c.task, c.fields[0].now]), [['duplicates', 'other'], ['draft', 'Mein Text.']]);
  assert.deepEqual([no.find().otherEventId, no.find().settled.title, no.log().target], [undefined, 'Nachtschicht', made._id]);
  settled(no.find());

  const auto = await setup({ auto: true }, (ids) => ({ ...ask(ids), category: { first: 'music', second: 'party', why: '' } }));
  await auto.decide(false);
  assert.deepEqual([auto.row(auto.find().eventId).status, auto.find().unsortedAt, auto.find().counted], ['published', soon, 'auto']);

  const lost = await setup({}, () => ({ ask: 'duplicate', otherEventId: 'events_99', fact: fact() })); // ours was deleted meanwhile
  await lost.decide(true);
  assert.equal(lost.row(lost.find().eventId).status, 'draft');
});

test('duplicate, a source\'s place: a yes fills ours, a no lists a new one', async () => {
  const ask = (ids: Row) => ({ ask: 'duplicate', otherPlaceId: ids.near, spot: spot({ phone: '+49 371 2' }) });
  const yes = await setup({ kind: 'maps' }, ask);
  await yes.decide(true);
  assert.deepEqual([yes.find().placeId, yes.find().otherPlaceId, yes.row(yes.ids.near).phone, yes.of('places').length], [yes.ids.near, undefined, '+49 371 2', 2]);
  const no = await setup({ kind: 'maps' }, ask);
  await no.decide(false);
  assert.deepEqual([no.row(no.find().placeId).name, no.of('places').length, no.log().target], ['Zum Anker', 3, no.find().placeId]);
  settled(no.find());
});

test('duplicate, two of ours: the older stays unless said otherwise, a no is remembered', async () => {
  const events = (ids: Row) => ({ ask: 'duplicate', eventId: ids.event, otherEventId: ids.other });
  const places = (ids: Row) => ({ ask: 'duplicate', placeId: ids.place, otherPlaceId: ids.near });
  for (const [ask, newer, older] of [[events, 'event', 'other'], [places, 'place', 'near']] as const) {
    for (const keepThis of [undefined, true]) {
      const w = await setup(null, ask);
      const [winner, loser] = keepThis ? [w.ids[newer], w.ids[older]] : [w.ids[older], w.ids[newer]];
      await w.decide(true, { keepThis });
      assert.deepEqual([w.row(winner).status, w.row(loser).status, w.log().target, w.of('finds').length], ['published', 'hidden', winner, 0]);
    }
    const no = await setup(null, ask);
    await no.decide(false);
    assert.deepEqual([no.row(no.ids[newer]).status, no.row(no.ids[older]).status], ['published', 'published']);
    settled(no.find(), true);
  }
});

test('nothing asked, nothing to decide', async () => {
  const w = await setup({}, (ids) => ({ eventId: ids.event, fact: fact() }));
  await assert.rejects(w.decide(true), (e: Row) => e.data === 'not pending');
  const empty = await setup({}, () => ({ ask: 'new' }));
  await assert.rejects(empty.decide(true), (e: Row) => e.data === 'not pending');
});
