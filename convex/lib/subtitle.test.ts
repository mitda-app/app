import assert from 'node:assert/strict';
import { test } from 'node:test';

import { covers, dateOnly, partsOf, saidParts, splitTitle, titleIs } from './subtitle.ts';

const split = (s: string) => {
  const p = splitTitle(s);
  return p.subtitle ? `${p.title} + ${p.subtitle}` : p.title;
};

// Real titles of the Chemnitz sources (dev backend, 2026-12-09), and what they become.
const SPLIT: [string, string][] = [
  ['Good Feeling - Die 2010er Party Dez 26', 'Good Feeling + Die 2010er Party Dez 26'],
  ['Familienkino: Wildwood', 'Wildwood + Familienkino'],
  ['Party: Groove Lab by Reiz', 'Groove Lab by Reiz + Party'],
  ['LIVE: ZARTMANN', 'ZARTMANN + LIVE'],
  ['LIVE: MONET192', 'MONET192 + LIVE'],
  ['Thunder Road: Die Bruce Springsteen Hommage 🎸🇺🇸', 'Thunder Road + Die Bruce Springsteen Hommage 🎸🇺🇸'],
  ['Die Tribute von Panem: Sunrise On The Reaping (OmdU)', 'Die Tribute von Panem + Sunrise On The Reaping (OmdU)'],
  ['SEBASTIAN BECKER: "UND ES WIRD TROTZDEM WIEDER SOMMER WERDEN."', 'SEBASTIAN BECKER + UND ES WIRD TROTZDEM WIEDER SOMMER WERDEN.'],
  ['LESUNG SEBASTIAN BECKER: “UND ES WIRD TROTZDEM WIEDER SOMMER WERDEN.“', 'LESUNG SEBASTIAN BECKER + UND ES WIRD TROTZDEM WIEDER SOMMER WERDEN.'],
  ['TRANSMISSION THE SOUND OF JOY DIVISION (UK) – LOVE WILL TEAR US APART TOUR 2027', 'TRANSMISSION THE SOUND OF JOY DIVISION (UK) + LOVE WILL TEAR US APART TOUR 2027'],
  ['JANIZ | Albumrelease', 'JANIZ + Albumrelease'],
  ['ZEBRA - AFROBEATS, DANCEHALL & AMPIANO', 'ZEBRA + AFROBEATS, DANCEHALL & AMPIANO'],
  ['SUPERRR BINGO - WEIHNACHTSEDITION', 'SUPERRR BINGO + WEIHNACHTSEDITION'],
  ['G L U T · Ausstellung', 'G L U T + Ausstellung'],
  ['Livemusik mit „Traveler“ – Songwriter, Rock, Pop, Blues', 'Livemusik mit „Traveler“ + Songwriter, Rock, Pop, Blues'],
  ['Livemusik mit „Blue Ways‘ – Rock & Blues', 'Livemusik mit „Blue Ways‘ + Rock & Blues'],
  ['„Mampftag“ im City Pub – Wir senken die Preise!', '„Mampftag“ im City Pub + Wir senken die Preise!'],
  ['„Das Klassentreffen“ – Ich weiß, was ihr damals getan habt!', 'Das Klassentreffen + Ich weiß, was ihr damals getan habt!'],
  ['#redebedarf | ein feministisches Talk- und Showformat mit Gabi Reinhardt Superstar', '#redebedarf + ein feministisches Talk- und Showformat mit Gabi Reinhardt Superstar'],
  ['Spielvereinigung Sued – „Nutcracker Suite“ von Duke Ellington und Billy Strayhorn', 'Spielvereinigung Sued + „Nutcracker Suite“ von Duke Ellington und Billy Strayhorn'],
  ['Lukas Heinig und Freunde · Chemnitzer Jazzclub JAZZ JAM', 'Lukas Heinig und Freunde + Chemnitzer Jazzclub JAZZ JAM'],
  ['Dodge Boogie feat. Chris Harp – Bluestime', 'Dodge Boogie feat. Chris Harp + Bluestime'],
  ['Stefans Geige – Eine Spurensuche mit Dieter Beckert und dem Ensemble El Perro Andaluz', 'Stefans Geige + Eine Spurensuche mit Dieter Beckert und dem Ensemble El Perro Andaluz'],
  // Unsure ones, as the heuristic decides today (the model, where it reads, and an admin can do better):
  ['Tangoecho – Mittwochsmilonga', 'Tangoecho + Mittwochsmilonga'],
  ['CHEMNITZ: Lennart Schilgen – Abwesenheitsnotizen. Lieder und Gedichte.', 'Lennart Schilgen – Abwesenheitsnotizen. Lieder und Gedichte. + CHEMNITZ'],
  ['Fotoausstellung: Victoria Kämpfe »Serviert« – Eine künstlerische Auseinandersetzung zum Neunerlei', 'Victoria Kämpfe »Serviert« – Eine künstlerische Auseinandersetzung zum Neunerlei + Fotoausstellung'],
  ['Jindrich Staidel präsentiert ADVENT, ADVENT – ZEIT RENNT !', 'Jindrich Staidel präsentiert ADVENT, ADVENT + ZEIT RENNT !'],
  ['DREI AUF EINS – MUSIK & FOTOGRAFIE + Lukas Diller', 'DREI AUF EINS + MUSIK & FOTOGRAFIE + Lukas Diller'],
];

const WHOLE = [
  'Umsonst & Drinnen',
  'Forgotten Gems Dez 26', // no separator: a date at the end stays (never rewritten)
  'SUBØHM DEZ 26',
  'LAMMEL | LAUER | MEINIG + LISA BUCHHOLZ', // a list of names
  'Stammtisch “Teilhabe Kultur: Kulturbegleitung & Ehrenamt inklusiv” bei der Monatgskneipe', // the colon is inside the quotes
  'Chemnitz- ABBA PARTY TOUR / MAMMA MIA',
  'Avelo »Frau in Feindlichkeit«',
  '[RE]TURN w/ Fred V (UK)',
  'Krimi Dinner „Das Klassentreffen“ Ich weiß, was ihr damals getan habt!',
  'Stoner und Kraut mit Zhaat + Quantenfett + Goat Generator',
  'Kneipenquiz im U Brambory Chemnitz',
  'CLUBKONZERT SISKA\'S ELEMENT',
  // Made up, the cases that must not split:
  'A-ha',
  '20:15 Uhr',
  'Rock - Pop',
  'Jazz - Blues - Soul',
  'Tatort: Chemnitz',
  'TATORT: CHEMNITZ',
  'Ü30 (Pop - Rock - Schlager) im Club',
];

test('splitTitle: real titles', () => {
  for (const [written, want] of SPLIT) assert.equal(split(written), want);
  for (const written of WHOLE) assert.equal(split(written), written);
});

test('splitTitle: a part that is only a date falls away, a date inside a subtitle stays', () => {
  assert.equal(split('Good Feeling - Dez 26'), 'Good Feeling');
  assert.equal(split('Good Feeling | Sa. 13.12.'), 'Good Feeling');
  assert.equal(split('Sa. 13.12. - Good Feeling'), 'Good Feeling');
  assert.equal(split('Good Feeling - Die 2010er Party Dez 26'), 'Good Feeling + Die 2010er Party Dez 26');
  assert.ok(dateOnly('ab 20:00 Uhr') && dateOnly('Samstag, 13. Dezember 2026') && !dateOnly('Die 2010er Party') && !dateOnly('🎸'));
});

test('splitTitle: labels, limits, every split covers the written title', () => {
  assert.equal(split('Konzert - Die Band von nebenan'), 'Die Band von nebenan + Konzert');
  assert.equal(split('Kinderkino: Der Grüffelo'), 'Der Grüffelo + Kinderkino');
  const long = `${'Wort '.repeat(30)}- Ende vom Lied`; // a part over 120 is not cut off: the title stays whole (and is sliced as before)
  assert.equal(splitTitle(long).subtitle, undefined);
  assert.equal(splitTitle(long).title.length, 120);
  for (const [written] of SPLIT) {
    const p = splitTitle(written);
    assert.ok(covers(written, p.title, p.subtitle), written);
  }
});

test('saidParts: the model’s parts only when the written title backs them', () => {
  const t = 'Good Feeling - Die 2010er Party Dez 26';
  assert.deepEqual(saidParts(t, 'Good Feeling', 'Die 2010er Party Dez 26'), { name: 'Good Feeling', subtitle: 'Die 2010er Party Dez 26' });
  assert.deepEqual(saidParts(t, 'Good Feeling', 'Die 2010er Party'), { name: 'Good Feeling', subtitle: 'Die 2010er Party' }); // the date may go
  assert.equal(saidParts(t, 'Good Feeling', 'Die beste Party'), undefined); // invented
  assert.equal(saidParts(t, 'Good Feelings', undefined), undefined);
  assert.equal(saidParts(t, 'Feeling', 'Die 2010er Party'), undefined); // a word is lost
  assert.deepEqual(saidParts(t, t, undefined), { name: t }); // "it is one name"
  assert.deepEqual(saidParts('Familienkino: Wildwood', 'Wildwood', undefined), { name: 'Wildwood', subtitle: 'Familienkino' }); // the rest is the subtitle
  assert.deepEqual(saidParts('Familienkino: Wildwood', 'Wildwood', 'Familienkino:'), { name: 'Wildwood', subtitle: 'Familienkino' });
  assert.deepEqual(saidParts('Forgotten Gems Dez 26', 'Forgotten Gems', undefined), { name: 'Forgotten Gems' });
  assert.equal(saidParts(t, undefined, 'Die 2010er Party'), undefined);
});

test('saidParts: a word our editors keep taking out may be lost, no other', () => {
  const cuts = ['chemnitz'];
  assert.deepEqual(saidParts('Baumesse Chemnitz', 'Baumesse', '', cuts), { name: 'Baumesse' });
  assert.deepEqual(saidParts('inspiration liebe - Hochzeitsmesse Chemnitz', 'inspiration liebe', 'Hochzeitsmesse', cuts), { name: 'inspiration liebe', subtitle: 'Hochzeitsmesse' });
  assert.deepEqual(saidParts('NINERS Chemnitz', 'NINERS Chemnitz', '', cuts), { name: 'NINERS Chemnitz' }); // the model keeps it where it belongs
  assert.equal(saidParts('Baumesse Chemnitz abgesagt', 'Baumesse', '', cuts)?.subtitle, 'Chemnitz abgesagt');
  assert.deepEqual(saidParts('Baumesse Chemnitz', 'Baumesse', ''), { name: 'Baumesse', subtitle: 'Chemnitz' });
  assert.ok(titleIs({ title: 'Baumesse' }, { title: 'Baumesse Chemnitz', name: 'Baumesse' }));
});

test('partsOf and titleIs', () => {
  const f = { title: 'Good Feeling - Die 2010er Party Dez 26' };
  assert.deepEqual(partsOf(f), { title: 'Good Feeling', subtitle: 'Die 2010er Party Dez 26' });
  assert.deepEqual(partsOf({ ...f, name: f.title }), { title: f.title }); // the model's "one name" beats the heuristic
  assert.ok(titleIs({ title: f.title }, f)); // an older event, or someone who wants it whole
  assert.ok(titleIs(partsOf(f), f));
  assert.ok(titleIs({ title: 'Die 2010er Party', subtitle: 'Good Feeling' }, f)); // cut by hand the other way round
  assert.ok(!titleIs({ title: 'Good Feeling' }, f)); // the rest is missing: not the source's title
  assert.ok(!titleIs({ title: 'Karaoke Night' }, { title: 'Karaoke Night Deluxe' }));
  assert.ok(!titleIs({ title: 'Good Feeling', subtitle: 'Die 90er Party' }, f));
});
