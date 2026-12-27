/// <reference types="node" />
// Run: node --test convex/lib/mail.test.ts
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { accountTermsMail, ART, conversationMail, guessLang, launchMail, loginMail, noticeMail, render, termsMail, waitlistMail } from './mail.ts';

test('render: user text is escaped, only http(s) links', () => {
  const { html } = render({ preheader: 'p', title: '<b>Bar & Co</b>', lines: ['"x"'], cta: { label: 'Go', url: 'javascript:alert(1)' }, footer: 'f' });
  assert.ok(html.includes('&lt;b&gt;Bar &amp; Co&lt;/b&gt;'));
  assert.ok(!html.includes('<b>Bar'));
  assert.ok(html.includes('href="#"'));
});

test('render: mailto stays, button link is spelled out, legal links in the footer', () => {
  const { html, text } = render({ preheader: 'p', title: 't', lines: [], cta: { label: 'Go ›', url: 'https://mitda.de/v/x' }, after: [{ text: 'Doch nicht?', link: { label: 'Löschen', url: 'https://mitda.de/s' } }], footer: 'f' }, 'https://mitda.de');
  assert.ok(html.includes('href="mailto:hallo@mitda.de"'));
  assert.ok(html.includes('Button klappt nicht? Öffne <a href="https://mitda.de/v/x"'));
  assert.ok(html.includes('https://mitda.de/legal/imprint') && html.includes('https://mitda.de/mail/wordmark-tile.png'));
  assert.ok(text.includes('Doch nicht? https://mitda.de/s') && text.includes('Datenschutz: https://mitda.de/legal/privacy'));
});

test('render formal: the frame says Sie, in html and text', () => {
  const { html, text } = render({ preheader: 'p', title: 't', lines: [], cta: { label: 'Go ›', url: 'https://mitda.de/i' }, footer: 'f', formal: true }, 'https://mitda.de');
  for (const part of [html, text]) {
    assert.ok(part.includes('Sind Sie mitda?') && part.includes('Fragen? Antworten Sie einfach auf diese Mail oder schreiben Sie an'));
    assert.ok(!/Bist du|Antworte einfach|Öffne </.test(part));
  }
  assert.ok(!html.includes('googleapis')); // a mail loads nothing from third parties
  assert.ok(html.includes('Button klappt nicht? Öffnen Sie <a href="https://mitda.de/i"'));
});

test('render: the text part carries link and code', () => {
  const { text } = render({ preheader: 'p', title: 'Fast mitda.', lines: ['a'], cta: { label: 'Anmelden ›', url: 'https://mitda.de/x' }, codeLabel: 'Code:', code: '123456', footer: 'f' });
  assert.ok(text.includes('Anmelden: https://mitda.de/x'));
  assert.ok(text.includes('Code: 123456'));
  assert.ok(text.indexOf('https://') < text.indexOf('123456'));
});

test('render plain: no poster or button, links in the text, signature, legal footer', () => {
  const { html, text } = render(
    { preheader: 'p', title: 't', lines: ['Hi <Bar>,\nsiehe https://mitda.de/x.'], cta: { label: 'Öffnen ›', url: 'https://mitda.de/m' }, footer: 'f', plain: true, signature: 'Viele Grüße\nFelix von mitda' },
    'https://mitda.de',
  );
  assert.ok(!html.includes('wordmark') && !html.includes('border-radius:999px') && !html.includes('@font-face'));
  assert.ok(html.includes('Hi &lt;Bar&gt;,<br>siehe <a href="https://mitda.de/x" style="color:#004AFD">https://mitda.de/x</a>.'));
  assert.ok(html.includes('Öffnen: <a href="https://mitda.de/m"') && html.includes('Viele Grüße<br>Felix von mitda'));
  assert.ok(html.includes('https://mitda.de/legal/imprint'));
  assert.ok(text.includes('Öffnen: https://mitda.de/m') && text.includes('Felix von mitda\n\n--\nmitda · mitda.de'));
});

test('render en: the frame is English, in html and text', () => {
  const { html, text } = render({ lang: 'en', preheader: 'p', title: 't', lines: [], cta: { label: 'Go ›', url: 'https://mitda.de/i' }, footer: 'f' }, 'https://mitda.de');
  assert.ok(html.includes('<html lang="en">') && html.includes('Button not working? Open <a href="https://mitda.de/i"'));
  for (const part of [html, text]) {
    assert.ok(part.includes('Are you mitda?') && part.includes('Questions? Just reply to this mail or write to'));
    assert.ok(!/Bist du|Antworte einfach|Impressum|Datenschutz/.test(part));
  }
  assert.ok(text.includes('Privacy: https://mitda.de/legal/privacy'));
  // Unset = German, as before.
  assert.ok(render({ preheader: 'p', title: 't', lines: [], footer: 'f' }, 'https://mitda.de').html.includes('<html lang="de">'));
});

test('mail texts: German is the source, English on request', () => {
  assert.equal(loginMail('123456', 'https://mitda.de/x', 'de').subject, '123456 ist dein Code für mitda');
  const en = loginMail('123456', 'https://mitda.de/x', 'en');
  assert.equal(en.subject, '123456 is your code for mitda');
  assert.equal(en.mail.lang, 'en');
  assert.equal(en.mail.code, '123456');
  assert.equal(waitlistMail('https://mitda.de/waitlist?t=a', 'en').mail.title, 'One more click.');
  const launch = launchMail('https://mitda.de', 'en').mail;
  assert.deepEqual([launch.title, launch.cta?.url, launch.lang], ['Here we go.', 'https://mitda.de/get', 'en']);
  const plain = conversationMail({ body: 'Hi', summary: 'Hi', photos: 0, replyByMail: true, contact: true, venue: false, plain: true, writer: 'Felix' }, 'en');
  assert.equal(plain.signature, 'Best regards\nFelix from mitda');
  assert.deepEqual(plain.after, []);
});

test('guessLang: German unless English clearly leads', () => {
  assert.equal(guessLang('Hello, we are a bar and would like to be on your app. Thanks and regards'), 'en');
  assert.equal(guessLang('Hallo, wir sind eine Bar und wären gern dabei. Viele Grüße'), 'de');
  assert.equal(guessLang('Hi'), 'de');
  assert.equal(guessLang(''), 'de');
  assert.equal(guessLang('Hallo, ich habe eine Frage zu The Pub und dem Quiz for you.'), 'de');
});

test('render rich: the formatting in the html, the plain line in the text, in both looks', () => {
  const rich = [
    { kind: 'p' as const, spans: [{ text: 'Hi ' }, { text: '<du>', b: true }] },
    { kind: 'li' as const, spans: [{ text: 'eins', href: 'javascript:x' }] },
  ];
  for (const plain of [true, false]) {
    const { html, text } = render({ preheader: 'p', title: 't', lines: ['Hi <du>\n\n- eins', 'zweite'], rich, footer: 'f', plain }, 'https://mitda.de');
    assert.ok(html.includes('Hi <b>&lt;du&gt;</b>') && html.includes('•&nbsp; <a href="#"') && html.includes('zweite'));
    assert.ok(!html.includes('- eins') && text.includes('Hi <du>\n\n- eins'));
  }
});

test('conversationMail: a first mail does not say "you wrote to us"', () => {
  const o = { body: 'Hallo', summary: 'Hallo', photos: 0, replyByMail: true, contact: true, venue: false, plain: false };
  assert.ok(conversationMail(o, 'de').footer.includes('weil du uns geschrieben hast'));
  const first = conversationMail({ ...o, first: true }, 'de');
  assert.ok(first.title === 'Nachricht von mitda.' && !first.footer.includes('geschrieben hast'));
});

test('render facts and steps: escaped in the html, one line each in the text', () => {
  const { html, text } = render({ preheader: 'p', title: 't', lines: ['a'], facts: { title: 'Quiz <1>', rows: [['Wann', 'Sa., 20:00']] }, steps: ['eins', 'zwei'], footer: 'f' }, 'https://mitda.de');
  assert.ok(html.includes('Quiz &lt;1&gt;') && !html.includes('Quiz <1>') && html.includes('Sa., 20:00'));
  assert.ok(text.includes('a\n\nQuiz <1>\nWann: Sa., 20:00\n\n1. eins\n2. zwei'));
});

test('render: every file a mail loads is in public/mail, nothing from a third party', () => {
  for (const art of ART) {
    const { html } = render({ preheader: 'p', title: 't', art, lines: [], footer: 'f' }, 'https://mitda.de');
    const files = [...html.matchAll(/(?:src="|url\()([^")]+)/g)].map((m) => m[1]);
    assert.ok(files.includes(`https://mitda.de/mail/art-${art}.png`));
    for (const f of files) assert.ok(f.startsWith('https://mitda.de/mail/') && existsSync(f.replace('https://mitda.de', 'public')), f);
  }
});

test('termsMail: says what changes, from when, what happens then, and carries the whole text', () => {
  const o = { venue: 'Bar X', name: 'Lena Schmidt', changed: 'Neue Regel.', kept: ['Kostenlos: Kostet nichts.'], from: Date.UTC(2027, 2, 1, 12), url: 'https://mitda.de/m', text: '## 1. Eins\n\nA & <b>', soon: false };
  const { subject, mail } = termsMail(o, 'de');
  assert.equal(subject, 'Kurz dein Okay: neue Partnerbedingungen ab 1. März 2027');
  const { html, text } = render(mail, 'https://mitda.de');
  assert.ok(text.includes('Kurz dein Okay, Lena.') && text.includes('Neu: Neue Regel.\nDas bleibt: Kostet nichts.') && text.includes('ab dem 1. März 2027') && text.includes('kündigen') && text.includes('1. Eins\n\nA & <b>'));
  assert.ok(html.includes('<b>1. Eins</b>') && html.includes('A &amp; &lt;b&gt;'));
  assert.equal(termsMail({ ...o, soon: true }, 'en').subject, 'Still open: new partner terms from 1 March 2027');
});

test('accountTermsMail: says plainly that the contract ends without a yes', () => {
  const { text } = render(accountTermsMail({ changed: 'Neu.', kept: [], from: Date.UTC(2027, 2, 1, 12), url: 'https://mitda.de/terms-update', text: 'Alles', soon: false }, 'de').mail, 'https://mitda.de');
  assert.ok(text.includes('Kurz dein Okay.') && !text.includes('Das bleibt') && text.includes('Ab dem 1. März 2027') && text.includes('kündigen wir den Nutzungsvertrag') && text.includes('Alles'));
});

test('noticeMail: a short headline per kind, the entry named in the first line', () => {
  const { subject, mail } = noticeMail('item.rejected', 'Quiznacht braucht noch eine Änderung', 'Das Bild fehlt.', 'https://mitda.de/m', 'de');
  assert.equal(subject, 'Quiznacht braucht noch eine Änderung');
  assert.equal(mail.title, 'Fast live.');
  assert.deepEqual(mail.lines, ['Quiznacht braucht noch eine Änderung.', 'Das Bild fehlt.']);
  assert.equal(noticeMail('trust.changed', 't', 'b', 'https://mitda.de/m', 'en').mail.title, 'News in My Place.');
});
