// Wording we suggest for the managed legal texts (docs/tech/LEGAL.md "Suggestions"). Nothing here is online: Rechtstexte
// offers each to the admin, who takes it over into a new version, reads it and publishes it, or doesn't. Pure.
import type { LegalDoc } from '../../../../convex/lib/terms.ts';

/** Each edit swaps `from`, which stands in the text exactly once, for `to`. */
export type Proposal = { doc: LegalDoc; title: string; why: string; edits: readonly (readonly [from: string, to: string])[] };

/** The text with the proposal in it. The same text: it is in already. Null: the text has changed since and it no longer fits. */
export function apply(text: string, { edits }: Pick<Proposal, 'edits'>): string | null {
  let out = text;
  for (const [from, to] of edits) {
    // Nothing of an edit is left to do once its new words stand there, or for a mere removal once the old ones are gone.
    if (out.includes(to) && (to.includes(from) || !out.includes(from))) continue;
    const parts = out.split(from);
    if (parts.length !== 2) return null;
    out = parts.join(to);
  }
  return out;
}

export const PROPOSALS: readonly Proposal[] = [
  {
    doc: 'privacy',
    title: 'Tippfehler bei „Crew“',
    why: 'Vor dem Satz steht noch „1. >“. Ohne Ankündigung veröffentlichen.',
    edits: [['Crew: 1. > Deine Crew sind', 'Crew: Deine Crew sind']],
  },
  {
    doc: 'privacy',
    title: 'Ob unsere Mails ankommen',
    why: 'Muss online sein, bevor 1.119.0 auf den Server geht: Ab dann merken wir uns das 30 Tage. Ein Anwalt hat es noch nicht geprüft.',
    edits: [
      [
        'Newsletter verschicken wir nicht.',
        'Newsletter verschicken wir nicht. Zu jeder E-Mail speichern wir 30 Tage lang die Adresse, die Art der E-Mail, den Zeitpunkt und ob sie angekommen ist, zurückkam oder als Spam gemeldet wurde, aber nicht Betreff und Text. Nur wenn eine E-Mail nicht rausgeht, heben wir sie ganz auf, bis wir sie noch einmal geschickt oder erledigt haben, höchstens 30 Tage; Anmeldecodes nie. So merken wir, wenn dich etwas nicht erreicht, zum Beispiel dein Anmeldecode (Art. 6 Abs. 1 lit. f DSGVO). Ob du eine E-Mail öffnest oder worauf du darin tippst, erfassen wir nicht. E-Mails, die nicht nötig sind, bestellst du über den Link darin ab.',
      ],
    ],
  },
  {
    doc: 'privacy',
    title: 'Verlosungen',
    why: 'Muss online sein, bevor du „giveaways“ einschaltest. Ein Anwalt hat es noch nicht geprüft.',
    edits: [
      ['## 7. Crew, offene Runden, Listen und Einladungen', '## 7. Crew, offene Runden, Listen, Einladungen und Verlosungen'],
      [
        'Einladungen, die du nur per Link teilst, Nachrichten,',
        `Verlosungen: Machst du bei einer Verlosung mit, speichern wir dein Konto, wann du mitgemacht hast, mit wem du in einer Gruppe bist, ob ihr gezogen wurdet und ob du zusagst. Damit jede Person nur einmal mitmacht, speichern wir dazu den Geräte-Prüfwert (Abschnitt 2). In deiner Gruppe seht ihr eure Vornamen und wer zugesagt hat. Solange die Verlosung läuft, sieht die Vornamen auch, wer den Link hat. Gewinnst du und sagst zu, sieht das Team des Veranstalters den Namen aus deinem Konto, damit es dich am Einlass findet, und hakt dich dort ab. Wer sonst mitgemacht hat, erfährt es nicht. Gezogen wird automatisch per Zufall, nur die Größe der Gruppe gleichen wir aus. Rechtsgrundlagen sind Art. 6 Abs. 1 lit. b DSGVO und für die Prüfung auf mehrfache Teilnahme unser berechtigtes Interesse an einer fairen Verlosung (Art. 6 Abs. 1 lit. f DSGVO). Wir löschen das alles 30 Tage nach dem Event, spätestens beim täglichen Aufräumen danach.

Einladungen, die du nur per Link teilst, Nachrichten,`,
      ],
      ['Bei Deals mit Alkohol und Events mit Altersgrenze fragen wir einmal', 'Bei Deals mit Alkohol, Events mit Altersgrenze und Verlosungen fragen wir einmal'],
      ['Places und Marken nur das, was in Abschnitt 9 steht.', 'Places und Veranstalter nur das, was in den Abschnitten 7 und 9 steht, Marken nur das, was in Abschnitt 9 steht.'],
      ['Stimmen, Listen, Runden, Folgen,', 'Stimmen, Listen, Runden, Verlosungen, Folgen,'],
    ],
  },
  {
    doc: 'terms',
    title: 'Verlosungen',
    why: 'Gilt erst nach 30 Tagen, und jedes Konto muss zustimmen. Ein Anwalt hat es noch nicht geprüft.',
    edits: [
      ['## 6. Deals', '## 6. Deals und Verlosungen'],
      ['Für deren Leistung ist allein der Place bzw. Veranstalter verantwortlich.', 'Für deren Leistung ist allein der Place bzw. Veranstalter verantwortlich. Für Verlosungen gilt Abschnitt 6.'],
      [
        'und du den Code deshalb nicht zeigen kannst.',
        `und du den Code deshalb nicht zeigen kannst.

Verlosungen veranstalten wir. Den Gewinn stellt der Place oder Veranstalter, der bei der Verlosung steht, und gibt ihn auch aus. Es gelten die Teilnahmebedingungen, die du bei jeder Verlosung unter „So läuft die Verlosung“ findest. Die Teilnahme ist kostenlos und hängt von keinem Kauf ab. Wer falsche Angaben macht, mit mehreren Konten mitmacht oder die Verlosung manipuliert, kann ausgeschlossen werden, auch nach der Ziehung. Bekommst du deinen Gewinn vor Ort nicht, schreib uns, dann kümmern wir uns darum.`,
      ],
    ],
  },
  {
    doc: 'partners',
    title: 'Verlosungen',
    why: 'Gilt erst nach 30 Tagen, und jeder Place muss zustimmen. Ein Anwalt hat es noch nicht geprüft.',
    edits: [
      ['## 7. Deals', '## 7. Deals und Verlosungen'],
      [
        'Weitere persönliche Daten der Gäste geben wir nicht weiter.',
        `Weitere persönliche Daten der Gäste geben wir bei Deals nicht weiter.

Verlosungen: Ob ihr Verlosungen anbieten könnt, entscheiden wir. Bietet ihr über mitda etwas zur Verlosung an, sagt ihr uns verbindlich zu, dass ihr genau das und in dieser Anzahl an alle ausgebt, die gewinnen. Die Ziehung machen wir. Auf die Auswahl habt ihr keinen Einfluss. Die Anzahl könnt ihr bis zur Ziehung erhöhen, nicht verringern. Beenden könnt ihr eine Verlosung selbst nur, solange niemand mitmacht. Was ihr allen versprecht, die nicht gewinnen, gilt genauso.

Die Teilnahme darf nichts kosten und von keinem Kauf abhängen. Für Gewinne mit Alkohol gilt Abschnitt 8. Tabak, E-Zigaretten, Shishas, Cannabis und Glücksspiel sind als Gewinn nicht erlaubt.

Könnt ihr einen Gewinn nicht ausgeben, sagt ihr uns sofort Bescheid und bietet einen gleichwertigen Ersatz an. Bei Verlosungen sieht euer Team die Namen der Leute, die gewonnen und zugesagt haben. Diese Namen nutzt ihr nur, um den Gewinn auszugeben, und gebt sie nicht weiter.`,
      ],
      ['Stellt die Altersgrenzen von Deals und Events korrekt ein', 'Stellt die Altersgrenzen von Deals, Events und Verlosungen korrekt ein'],
      ['oder weil ihr einen Deal nicht erfüllt, stellt ihr', 'oder weil ihr einen Deal nicht erfüllt oder einen Gewinn nicht ausgebt, stellt ihr'],
    ],
  },
];
