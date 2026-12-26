/// <reference types="node" />
// Run: node --test convex/lib/facts.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { eventFacts, expectOf, marked, originsOf, placeFacts, siteFill, touched } from './facts.ts';

const week = [[{ from: 1080, to: 60 }], [], [], [], [], [], []];
const place = { name: 'Bar', address: 'Weg 1, Chemnitz', lat: 50, lng: 12, categories: ['bar'], tags: ['student'], setting: 'indoor', priceLevel: 2 };
const spot = { name: 'Bar', lat: 50, lng: 12, address: 'Weg 1, Chemnitz', category: 'bar' };
const event = { source: 'Weltecho', title: 'Quiz', startsAt: 1_000_000, categories: ['quiz'], isFree: false };
const fact = { title: 'Quiz', startsAt: 1_000_000, categories: ['quiz'] };

test('a place a person made: what is there is ok, what a guest lacks is missing, what it may not have is ok', () => {
  const f = placeFacts(place, { person: 'venue' });
  assert.deepEqual(f.name, { state: 'ok', origin: 'venue' });
  assert.deepEqual(f.priceLevel, { state: 'ok', origin: 'venue' });
  for (const k of ['hours', 'picture', 'description'] as const) assert.deepEqual(f[k], { state: 'missing' });
  for (const k of ['website', 'awareness'] as const) assert.deepEqual(f[k], { state: 'ok' });
  assert.equal(placeFacts({ ...place, address: '', categories: [], tags: [] }).tags.state, 'missing');
});

test('a place OpenStreetMap brought: the spot is the source, the rules are defaults, an edit is ours', () => {
  const f = placeFacts({ ...place, hours: { week, source: 'osm' }, website: 'https://bar.example' }, { spot });
  for (const k of ['name', 'address', 'pin', 'categories', 'hours', 'website'] as const) assert.deepEqual(f[k], { state: 'guess', origin: 'source' });
  for (const k of ['setting', 'priceLevel'] as const) assert.deepEqual(f[k], { state: 'guess', origin: 'default' });
  const edited = placeFacts({ ...place, name: 'Die Bar', priceLevel: 3, hours: { week } }, { spot });
  for (const k of ['name', 'priceLevel', 'hours'] as const) assert.deepEqual(edited[k], { state: 'ok', origin: 'admin' });
  assert.equal(placeFacts({ ...place, hours: { week }, websiteAt: 1 }, { spot }).hours.origin, 'ai'); // read from its website
});

test('a website fills what is open or only a rule said, never what a person set', () => {
  const said = { setting: 'mixed' as const, priceLevel: 1, tags: ['free'], ageMin: 18, bookingUrl: 'https://b.example', phone: '+49371123456', address: 'Weg 2', awareness: ['free_water'] };
  const bare = { ...place, tags: [], address: '', origins: { setting: 'default', priceLevel: 'ai' } };
  assert.deepEqual(siteFill(bare, said), { setting: 'mixed', priceLevel: 1, tags: ['free'], ageMin: 18, ageMax: undefined, bookingUrl: 'https://b.example', phone: '+49371123456', address: 'Weg 2', awarenessPending: ['free_water'] });
  assert.deepEqual(siteFill({ ...bare, origins: Object.fromEntries(['setting', 'priceLevel', 'tags', 'age', 'booking', 'phone', 'address', 'awareness'].map((f) => [f, 'admin'])) }, said), {});
  assert.deepEqual(siteFill({ ...place, setting: 'outdoor', priceLevel: 3, phone: '1' }, { setting: 'indoor', priceLevel: 1, tags: ['free'], phone: '2' }), {}); // no origin, but no rule's value either
  assert.deepEqual(siteFill({ ...place, origins: { categories: 'source' } }, { categories: ['beergarden', 'bar'] }), { categories: ['bar', 'beergarden'] });
  assert.deepEqual(siteFill({ ...place, origins: { categories: 'venue' } }, { categories: ['beergarden'] }), {});
  assert.deepEqual(siteFill(place, { categories: ['beergarden'] }), {}); // no origin: a person made it
  const park = { ...place, categories: ['park'], setting: 'outdoor', priceLevel: 0 };
  assert.deepEqual(siteFill(park, { priceLevel: 1 }), { priceLevel: 1 });
  assert.equal(placeFacts(park, { spot: { ...spot, category: 'park' } }).priceLevel.origin, 'default');
});

test('stored origins win; a confirmed guess is ok; leftovers are ignored', () => {
  const f = placeFacts({ ...place, hours: { week, source: 'osm' }, origins: { hours: 'admin', name: 'venue', tags: 'none:ai', description: 'admin' } }, { spot });
  assert.deepEqual(f.hours, { state: 'ok', origin: 'admin' });
  assert.deepEqual(f.name, { state: 'ok', origin: 'venue' });
  assert.deepEqual(f.tags, { state: 'ok', origin: 'admin' }); // a none-mark on a value that is there
  assert.deepEqual(f.description, { state: 'missing' }); // an origin without its value
});

test('why a fact is missing', () => {
  const unread = placeFacts({ ...place, website: 'https://bar.example', origins: { hours: 'none:source' } });
  for (const k of ['hours', 'picture', 'description'] as const) assert.deepEqual(unread[k], { state: 'missing', why: 'notTried' });
  const read = { ...place, website: 'https://bar.example', websiteAt: 1 };
  assert.deepEqual(placeFacts({ ...read, origins: { hours: 'none:source' } }).hours, { state: 'missing', why: 'sourceNone' });
  assert.deepEqual(placeFacts({ ...read, origins: { hours: 'none:ai' } }).hours, { state: 'missing', why: 'aiNone' });
  assert.deepEqual(placeFacts(read).hours, { state: 'missing' });
});

test('a venue change that waits; pictures', () => {
  const f = placeFacts({ ...place, description: 'Alt', pendingChange: { name: 'Bar 2', address: place.address, description: 'Neu' }, awarenessPending: ['team'] }, { person: 'venue' });
  assert.deepEqual(f.name, { state: 'waiting', origin: 'venue' });
  assert.equal(f.address.state, 'ok');
  assert.equal(f.description.state, 'waiting');
  assert.deepEqual(f.awareness, { state: 'waiting' });
  assert.deepEqual(placeFacts({ ...place, pendingChange: { name: place.name, address: place.address, description: 'Neu' } }).description, { state: 'waiting' });
  assert.deepEqual(placeFacts({ ...place, stockImage: {}, origins: { picture: 'admin' } }).picture, { state: 'guess', origin: 'stock' });
  assert.deepEqual(placeFacts({ ...place, imageUrl: 'https://x/y.jpg', imageCredit: {} }).picture, { state: 'guess', origin: 'source' });
  assert.deepEqual(placeFacts({ ...place, imageUrl: 'https://x/y.jpg', imageCredit: {}, imageId: 'id' }).picture, { state: 'ok', origin: 'admin' });
  assert.deepEqual(placeFacts({ ...place, imageHidden: true }).picture, { state: 'ok', origin: 'admin' });
});

test('an event a person made', () => {
  const f = eventFacts({ ...event, source: 'organizer', priceMin: 500, placeId: 'p' });
  for (const k of ['title', 'startsAt', 'place', 'categories', 'price'] as const) assert.deepEqual(f[k], { state: 'ok', origin: 'venue' });
  for (const k of ['endsAt', 'age', 'ticketUrl', 'program', 'awareness'] as const) assert.deepEqual(f[k], { state: 'ok' });
  for (const k of ['picture', 'description'] as const) assert.deepEqual(f[k], { state: 'missing' });
  assert.equal(eventFacts({ ...event, source: 'manual' }).title.origin, 'admin');
  assert.deepEqual(eventFacts({ ...event, source: 'manual' }, { placePicture: 'own' }).picture, { state: 'ok' });
  assert.deepEqual(eventFacts({ ...event, source: 'manual' }, { placePicture: 'stock' }).picture, { state: 'guess', origin: 'stock' });
});

test('an event a source brought: the fact, the model, the rules, our edits', () => {
  const e = { ...event, placeId: 'p', ageMin: 16, priceMin: 500, ticketUrl: 'https://t.example/1', description: 'Rate mit.' };
  const f = eventFacts(e, { fact, nightAge: 16 });
  for (const k of ['title', 'startsAt', 'place', 'categories'] as const) assert.deepEqual(f[k], { state: 'guess', origin: 'source' });
  assert.deepEqual(f.age, { state: 'guess', origin: 'default' }); // the house rule at a bar
  for (const k of ['price', 'ticketUrl', 'description'] as const) assert.deepEqual(f[k], { state: 'guess', origin: 'ai' }); // from the event's page
  assert.equal(eventFacts(e, { fact, reader: 'llm' }).title.origin, 'ai');
  assert.equal(eventFacts(e, { fact, reader: 'ical' }).age.origin, 'ai'); // no house rule here: read from the page

  const fixed = eventFacts({ ...e, title: 'Kneipenquiz', startsAt: 2_000_000 }, { fact: { ...fact, noTime: true, description: 'Anders.' }, edits: ['+time'] });
  assert.deepEqual(fixed.title, { state: 'ok', origin: 'admin' }); // reads otherwise than the source
  assert.deepEqual(fixed.startsAt, { state: 'ok', origin: 'admin' });
  assert.deepEqual(fixed.description, { state: 'ok', origin: 'admin' });
  assert.deepEqual(eventFacts(e, { fact: { ...fact, noTime: true } }).startsAt, { state: 'guess', origin: 'default' });
  assert.deepEqual(eventFacts({ ...e, categories: ['music'] }, { fact: { ...fact, categories: [] } }).categories, { state: 'guess', origin: 'default' });
  assert.deepEqual(eventFacts(e, { fact, edits: ['price'] }).price, { state: 'ok', origin: 'admin' });
  assert.deepEqual(eventFacts(event, { fact }).price, { state: 'missing' });
  assert.deepEqual(eventFacts({ ...event, origins: { description: 'none:ai', title: 'admin' } }, { fact }).description, { state: 'missing', why: 'aiNone' });
  assert.equal(eventFacts({ ...event, isFree: true }, { fact: { ...fact, isFree: true } }).price.origin, 'source');
});

test('origins to store on a new row are what the inference says', () => {
  assert.deepEqual(originsOf(eventFacts({ ...event, ageMin: 16 }, { fact: { ...fact, noTime: true }, reader: 'llm', nightAge: 16 })), { title: 'ai', startsAt: 'default', categories: 'ai', age: 'default' });
  assert.deepEqual(marked({ a: 'ai' }, ['a', 'b'], 'venue'), { a: 'venue', b: 'venue' });
});

test('touched: the facts a save changed', () => {
  assert.deepEqual(touched(place, { ...place, lat: 51, priceLevel: 3, imageHidden: true }), ['pin', 'picture', 'priceLevel']);
  assert.deepEqual(touched({ ...place, hours: { week, source: 'osm' } }, { ...place, hours: { week } }), []);
  assert.deepEqual(touched({ ...place, hours: { week } }, { ...place, hours: { week: [...week.slice(1), []] } }), ['hours']);
  assert.deepEqual(touched(event, { ...event, isFree: true, placeId: 'p', imageCrop: { x: 0, y: 0, zoom: 1 } }), ['place', 'price']);
  assert.deepEqual(touched(event, { ...event }), []);
});

test('expectOf: the sent keys only, whatever their order and the order of an object\'s keys', () => {
  const card = { name: 'Bar', hours: { week, unset: [1] }, description: undefined, image: 'x' };
  assert.equal(expectOf(card, ['name', 'hours', 'image']), expectOf({ hours: { unset: [1], week }, name: 'Bar' }, ['hours', 'name']));
  assert.equal(expectOf(card, ['description']), '[["description",null]]');
  assert.notEqual(expectOf(card, ['name']), expectOf({ ...card, name: 'Bar 2' }, ['name']));
});

test('a split title still counts as the source’s, and the subtitle belongs to the title fact', () => {
  const said = { ...fact, title: 'Good Feeling - Die 2010er Party' };
  const e = { ...event, title: 'Good Feeling', subtitle: 'Die 2010er Party' };
  assert.equal(eventFacts(e, { fact: said }).title.origin, 'source');
  assert.equal(eventFacts({ ...e, subtitle: 'Die beste Party' }, { fact: said }).title.origin, 'admin');
  assert.deepEqual(touched(e, { ...e, subtitle: 'Die 2000er Party' }), ['title']);
});
