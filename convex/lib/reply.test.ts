/// <reference types="node" />
// Run: node --test convex/lib/reply.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addressOf, cap, cutQuote, fill, forSignUps, isAutoReply, replyToken, subjectOf, textOf, verifySvix, contactBody } from './reply.ts';

// Svix's published test vector.
const vector = {
  secret: 'whsec_plJ3nmyCDGBKInavdOK15jsl',
  id: 'msg_loFOjxBNrRLzqYUf',
  timestamp: '1731705121',
  body: '{"event_type":"ping","data":{"success":true}}',
  signature: 'v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=',
  now: 1731705121_000,
};

test('svix: the published vector passes, among several signatures too', async () => {
  assert.equal(await verifySvix(vector), true);
  assert.equal(await verifySvix({ ...vector, signature: `v1,AAAA ${vector.signature}` }), true);
});

test('svix: a changed body, id, secret or signature fails', async () => {
  assert.equal(await verifySvix({ ...vector, body: vector.body + ' ' }), false);
  assert.equal(await verifySvix({ ...vector, id: 'msg_other' }), false);
  assert.equal(await verifySvix({ ...vector, secret: 'whsec_' + btoa('another key') }), false);
  assert.equal(await verifySvix({ ...vector, secret: 'plJ3nmyCDGBKInavdOK15jsl' }), false);
  assert.equal(await verifySvix({ ...vector, signature: 'v2,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=' }), false);
  assert.equal(await verifySvix({ ...vector, signature: 'v1,not base64!' }), false);
  assert.equal(await verifySvix({ ...vector, signature: '' }), false);
});

test('svix: 5 minutes tolerance both ways', async () => {
  assert.equal(await verifySvix({ ...vector, now: vector.now + 299_000 }), true);
  assert.equal(await verifySvix({ ...vector, now: vector.now - 299_000 }), true);
  assert.equal(await verifySvix({ ...vector, now: vector.now + 301_000 }), false);
  assert.equal(await verifySvix({ ...vector, now: vector.now - 301_000 }), false);
  assert.equal(await verifySvix({ ...vector, timestamp: 'abc' }), false);
});

test('reply token from to / received_for, domain case-insensitive, token case kept', () => {
  assert.equal(replyToken(['hallo@mitda.de', 't-Ab_9-xY@Reply.Mitda.DE'], 'reply.mitda.de'), 'Ab_9-xY');
  assert.equal(replyToken(['mitda <t-Tok3n@reply.mitda.de>'], 'reply.mitda.de'), 'Tok3n');
  assert.equal(replyToken(['t-abc@reply.mitda.de.evil.com', 't-abc@xreply.mitda.de', 'x-t-abc@reply.mitda.de'], 'reply.mitda.de'), null);
  assert.equal(replyToken(['t-abc@reply.mitda.de'], ''), null);
  assert.equal(replyToken(['t-a.b@reply.mitda.de'], 'reply.mitda.de'), null);
});

test('mail to our sign-up address, among others and in any spelling', () => {
  assert.ok(forSignUps(['x@example.org', 'mitda <Apps@mitda.de>']));
  assert.ok(!forSignUps(['hallo@mitda.de', 'whatsapps@mitda.de']));
});

test('addressOf', () => {
  assert.equal(addressOf('Lena Kraus <Lena@Bar.de>'), 'lena@bar.de');
  assert.equal(addressOf(' lena@bar.de '), 'lena@bar.de');
});

test('auto-replies, bounces and list mail are recognised', () => {
  const person = { headers: {}, from: 'lena@bar.de', subject: 'Re: mitda: Dein Event' };
  assert.equal(isAutoReply(person), null);
  assert.equal(isAutoReply({ ...person, headers: { 'auto-submitted': 'no' } }), null);
  assert.equal(isAutoReply({ ...person, headers: { 'auto-submitted': 'auto-replied' } }), 'auto-submitted');
  assert.equal(isAutoReply({ ...person, headers: { precedence: 'bulk' } }), 'precedence');
  assert.equal(isAutoReply({ ...person, headers: { precedence: 'auto_reply' } }), 'precedence');
  assert.equal(isAutoReply({ ...person, headers: { 'x-autoreply': 'yes' } }), 'x-autoreply');
  assert.equal(isAutoReply({ ...person, headers: { 'x-auto-response-suppress': 'All' } }), 'x-auto-response-suppress');
  assert.equal(isAutoReply({ ...person, headers: { 'list-id': '<news.bar.de>' } }), 'list-id');
  assert.equal(isAutoReply({ ...person, headers: { 'return-path': '<>' } }), 'bounce');
  assert.equal(isAutoReply({ ...person, headers: { 'return-path': '<lena@bar.de>' } }), null);
  assert.equal(isAutoReply({ ...person, from: 'MAILER-DAEMON@mx.bar.de' }), 'sender');
  assert.equal(isAutoReply({ ...person, from: 'Bar <no-reply@bar.de>' }), 'sender');
  assert.equal(isAutoReply({ ...person, from: 'noreply@bar.de' }), 'sender');
  assert.equal(isAutoReply({ ...person, from: 'noreen@bar.de' }), null);
  for (const subject of ['Automatische Antwort: mitda: Hallo', 'AW: Abwesenheitsnotiz', 'Out of Office: Hi', 'Autoreply: x', 'Undeliverable: mitda', 'Unzustellbar: mitda', 'Delivery Status Notification (Failure)']) {
    assert.equal(isAutoReply({ ...person, subject }), 'subject', subject);
  }
});

test('Gmail, German, attribution wrapped over two lines', () => {
  const mail = 'Passt, machen wir so!\n\nLena\n\nAm Fr., 27. Nov. 2026 um 14:03 Uhr schrieb mitda <\nt-abc@reply.mitda.de>:\n\n> Kannst du das Foto tauschen?\n';
  assert.equal(cutQuote(mail), 'Passt, machen wir so!\n\nLena');
});

test('Gmail, German, attribution on one line', () => {
  assert.equal(cutQuote('Ja, gerne.\n\nAm Fr., 27. Nov. 2026 um 14:03 Uhr schrieb mitda <t-abc@reply.mitda.de>:\n> Hallo'), 'Ja, gerne.');
});

test('Gmail / Apple Mail, English, wrapped', () => {
  const mail = 'Sounds good, thanks.\r\n\r\nOn Fri, Nov 27, 2026 at 2:03 PM mitda <t-abc@reply.mitda.de>\r\nwrote:\r\n\r\n> Could you swap the photo?';
  assert.equal(cutQuote(mail), 'Sounds good, thanks.');
});

test('Outlook, German header block', () => {
  const mail = 'Hallo,\nist erledigt.\n\nViele Grüße\nTom\n\nVon: mitda <t-abc@reply.mitda.de>\nGesendet: Freitag, 27. November 2026 14:03\nAn: tom@bar.de\nBetreff: mitda: Foto\n\nKannst du das Foto tauschen?';
  assert.equal(cutQuote(mail), 'Hallo,\nist erledigt.\n\nViele Grüße\nTom');
});

test('Outlook, English header block with bold labels and an underscore line', () => {
  const mail = 'Done.\n\n________________________________\n*From:* mitda <t-abc@reply.mitda.de>\n*Sent:* Friday, November 27, 2026 2:03 PM\n*To:* tom@bar.de';
  assert.equal(cutQuote(mail), 'Done.');
  assert.equal(cutQuote('Done.\n\nFrom: mitda <t-abc@reply.mitda.de>\nDate: Friday\nTo: tom@bar.de'), 'Done.');
});

test('"From:" in the reply itself is not a quote', () => {
  assert.equal(cutQuote('From: tomorrow on we open at 18 Uhr.\nThanks!'), 'From: tomorrow on we open at 18 Uhr.\nThanks!');
});

test('Original-Message separators', () => {
  assert.equal(cutQuote('Ok!\n\n-----Ursprüngliche Nachricht-----\nVon: mitda'), 'Ok!');
  assert.equal(cutQuote('Ok!\n\n-----Original Message-----\nFrom: mitda'), 'Ok!');
});

test('signature after "-- " goes, trailing blank lines too', () => {
  assert.equal(cutQuote('Klar, kommt morgen.\n\n-- \nBar Rosa\nHauptstr. 1\n\n'), 'Klar, kommt morgen.');
});

test('only a quote is empty; a mail without a quote stays whole', () => {
  assert.equal(cutQuote('\n\nAm Fr., 27. Nov. 2026 um 14:03 Uhr schrieb mitda <t-abc@reply.mitda.de>:\n> Hallo'), '');
  assert.equal(cutQuote('> Hallo\n> du'), '');
  assert.equal(cutQuote('Hallo,\n\nwir haben ab Dezember neue Öffnungszeiten.\nSa bis 3 Uhr.'), 'Hallo,\n\nwir haben ab Dezember neue Öffnungszeiten.\nSa bis 3 Uhr.');
});

test('textOf: tags out, entities decoded, line breaks kept, blockquote marked', () => {
  const html =
    '<html><head><style>p{color:red}</style></head><body><div dir="ltr">Hallo&nbsp;ihr,<br>passt &amp; danke!</div><p>Gr&uuml;&szlig;e &#8211; Lena &#x1F600;</p>' +
    '<div class="gmail_quote"><blockquote class="gmail_quote">Kannst du &lt;das&gt; tauschen?</blockquote></div></body></html>';
  const text = textOf(html);
  assert.equal(text, 'Hallo ihr,\npasst & danke!\nGrüße – Lena 😀\n\n> Kannst du <das> tauschen?');
  assert.equal(cutQuote(text), 'Hallo ihr,\npasst & danke!\nGrüße – Lena 😀');
});

test('a line that starts with "Am"/"On" but names no date is the reply, not an attribution', () => {
  assert.equal(cutQuote('Am Montag passt es.\nLena schrieb mir:\nbis dann'), 'Am Montag passt es.\nLena schrieb mir:\nbis dann');
  assert.equal(cutQuote('On second thought, Tom\nwrote:\nyes'), 'On second thought, Tom\nwrote:\nyes');
  assert.equal(cutQuote('Ok.\n\nAm 27.11.2026 um 14:03 schrieb mitda:\n> Hallo'), 'Ok.');
});

test('textOf and cutQuote stay linear on crafted input', () => {
  for (const html of ['<style'.repeat(13333), '<!--'.repeat(30000), '<blockquote '.repeat(40000), '<a style '.repeat(40000), ' '.repeat(100_000) + 'x', '<'.repeat(100_000)]) {
    const at = performance.now();
    textOf(html);
    assert.ok(performance.now() - at < 500, html.slice(0, 12));
  }
  const at = performance.now();
  cutQuote(`Am 1 ${'schrieb:'.repeat(20000)}x\nOn 1 ${'wrote: '.repeat(20000)}x`);
  assert.ok(performance.now() - at < 500);
});

test('subject, cap, fill', () => {
  assert.equal(subjectOf('\n  Kurze Frage zu deinem Event  \nmehr'), 'mitda: Kurze Frage zu deinem Event');
  assert.equal(subjectOf('x'.repeat(80)).length, 'mitda: '.length + 60);
  assert.equal(cap('abcdef', 4), 'abc…');
  assert.equal(cap('abc', 4), 'abc');
  assert.equal(fill('Hallo {venue}, zu „{title}“: {title}', { venue: 'Bar Rosa', title: 'Quiz' }), 'Hallo Bar Rosa, zu „Quiz“: Quiz');
  assert.equal(fill('Hallo {venue}, {title}', { venue: 'Bar Rosa' }), 'Hallo Bar Rosa, {title}');
});

test('contactBody: a new subject leads, a reply subject or a repeated one does not', () => {
  assert.equal(contactBody('Frage zu Tickets', 'Hallo, …'), 'Frage zu Tickets\n\nHallo, …');
  assert.equal(contactBody('AW: mitda: Hallo', 'Danke!'), 'Danke!');
  assert.equal(contactBody('Re: x', 'ok'), 'ok');
  assert.equal(contactBody('Hallo', 'Hallo zusammen'), 'Hallo zusammen');
  assert.equal(contactBody(undefined, 'ok'), 'ok');
  assert.equal(contactBody('Nur Betreff', ''), 'Nur Betreff');
});
