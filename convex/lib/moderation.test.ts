/// <reference types="node" />
// Run: node --test convex/lib/moderation.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULTS, OPT_IN, stopOf, withOptIn } from './aiCost.ts';
import { invitationParts, lookInput, placeParts, readLook, takeContacts, together } from './moderation.ts';

const guest = {
  title: 'Glühwein im Hof',
  note: 'Wir machen Feuer. Bring eine Tasse mit.',
  where: { kind: 'home', address: 'Zietenstraße 12, 09130 Chemnitz' },
  hostName: 'Hostina',
  hostId: 'users-id-1',
  hostGuest: 'guest-token-1',
  shareToken: 'share-token-1',
  publishRequest: { district: 'Sonnenberg', maxGuests: 12, adultsOnly: true, contact: { name: 'Hostina Beispielname', email: 'hostina@example.org', phone: '0151 00001234' } },
  publishReply: 'unsere Antwort',
};

test('what goes to the model about an invitation: its public words and nothing else', () => {
  const { parts } = takeContacts(invitationParts(guest), guest.where.address);
  assert.deepEqual(Object.keys(parts).sort(), ['district', 'text', 'title', 'where']);
  const sent = lookInput('gathering', parts);
  for (const secret of ['Zietenstra', '09130', 'Hostina', 'Beispielname', 'example.org', '00001234', 'users-id-1', 'guest-token-1', 'share-token-1', 'unsere Antwort']) assert.ok(!sent.includes(secret), `${secret} is in the ask`);
  assert.ok(sent.includes('Sonnenberg') && sent.includes('Bring eine Tasse mit.'));
  assert.equal(invitationParts({ ...guest, where: { kind: 'spot', label: 'Schlossteich' } }).where, 'Schlossteich');
});

const found = (text: string, home?: string) => takeContacts({ text }, home).found.map((f) => [f.kind, f.text]);
test('contacts are found by code, and what is found is not sent', () => {
  assert.deepEqual(found('Tor zu? 0151 0000 1234, einfach klingeln'), [['phone', '0151 0000 1234']]);
  assert.deepEqual(found('Ruf an: +49 (0)371/123456.'), [['phone', '+49 (0)371/123456']]);
  assert.deepEqual(found('0151.22.33.4444'), [['phone', '0151.22.33.4444']]);
  assert.deepEqual(found('Schreib an lena.b@post.example oder lena (at) post (punkt) de'), [['mail', 'lena.b@post.example'], ['mail', 'lena (at) post (punkt) de']]);
  assert.deepEqual(found('Mehr auf www.party.example/los, insta @lena_04 und party.de.'), [['link', 'www.party.example/los'], ['link', '@lena_04'], ['link', 'party.de']]);
  for (const fine of ['Am 05.12.2026 20 Uhr', '09.00-10.30 Brunch', 'Bier @lokal', 'z.B. um 19:30 Uhr, 5 € für 10 Leute', 'Seit 1999 dabei.Und du?', 'PLZ 09111']) assert.deepEqual(found(fine), [], fine);
  assert.equal(takeContacts({ text: 'Ruf 0151 0000 1234 an.' }).parts.text, 'Ruf [Telefonnummer] an.');
});

test('a street counts only at a home, its own one also without the number', () => {
  const home = 'Zietenstraße 12, 09130 Chemnitz';
  assert.deepEqual(found('Kommt in die Zietenstraße, zweiter Stock', home), [['address', 'Zietenstraße']]);
  assert.deepEqual(found('Hinterhaus Zwickauer Straße 7b, klingeln', home), [['address', 'Zwickauer Straße 7b']]);
  assert.deepEqual(found('Zu Fuß: Fußweg 5 Minuten, Platz für 12', home), []);
  assert.deepEqual(found('Treff: Zwickauer Straße 7'), []);
});

const says = (over = {}) => ({ flags: ['insult'], marks: ['Idiot'], sure: 'sure', why: 'Beleidigt jemanden.', rule: '', ...over });
test('a marked passage must stand in the text, letter for letter', () => {
  const parts = { title: 'Party', text: 'Kein Zutritt für den Idiot von oben' };
  assert.deepEqual(readLook(says({ marks: ['Idiot', 'idiot', 'Party für alle', '', 7] }), parts), { sure: 'sure', why: 'Beleidigt jemanden.', kinds: ['insult'], marks: ['Idiot'] });
  assert.deepEqual(readLook(says({ flags: [], marks: ['Idiot'] }), parts)?.marks, []);
});
test('only fixed words come back, and a guess at "fine" is no yes', () => {
  assert.deepEqual(readLook(says({ flags: ['approve', 'phone', 'threat', 'insult'], marks: [] }), {})?.kinds, ['threat', 'insult']); // its order: the worst first
  assert.deepEqual(readLook(says({ flags: [], sure: 'unsure' }), {})?.kinds, ['unclear']);
  for (const bad of [null, {}, says({ sure: 'very' }), says({ flags: 'none' })]) assert.equal(readLook(bad, {}), undefined);
});
test('code leads, the model adds; without the model code’s finds stand', () => {
  const f = [{ kind: 'phone' as const, text: '0151 0000 1234' }];
  assert.deepEqual(together(f, undefined).kinds, ['phone']);
  const both = together(f, { sure: 'unsure', why: 'Beleidigt jemanden.', kinds: ['insult'], marks: ['Idiot'] });
  assert.deepEqual([both.sure, both.kinds, both.marks], ['sure', ['phone', 'insult'], ['0151 0000 1234', 'Idiot']]);
  assert.deepEqual(together([], undefined), { kinds: [], marks: [] }); // no answer: no word, the card is as today
});

test('a Place’s text: the one that waits before the live one, none without', () => {
  assert.deepEqual(placeParts({ name: 'Hof', description: 'alt', pendingChange: { name: 'Hofcafé', description: 'neu' } }), { title: 'Hofcafé', text: 'neu' });
  assert.equal(placeParts({ name: 'Hof' }), null);
});

test('moderation is off until an admin turns it on, also with settings older than it', () => {
  assert.ok(OPT_IN.includes('moderation'));
  const old = { on: true, cap: DEFAULTS.cap, off: ['post'] };
  for (const s of [DEFAULTS, old]) assert.equal(stopOf(withOptIn(s), 0, 'moderation'), 'ai off');
  assert.equal(stopOf(withOptIn(old), 0, 'draft'), null);
  assert.equal(stopOf(withOptIn({ ...old, optIn: ['moderation'] }), 0, 'moderation'), null);
  assert.equal(stopOf(withOptIn({ ...old, on: false, optIn: ['moderation'] }), 0, 'moderation'), 'ai off');
});
