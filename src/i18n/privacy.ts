// What the legal texts promise guests, in the app (docs/tech/LEGAL.md): consent to changed Nutzungsbedingungen, the
// counting switch in Einstellungen, and "Meine Daten" in Konto.
export const de = {
  terms: {
    title: 'Neue Nutzungsbedingungen.',
    // What changed in the version in force, in one line. Rewrite it with every raise of USER_TERMS (convex/lib/terms.ts).
    changed: 'Wir haben die Nutzungsbedingungen überarbeitet.',
    body: '%{changed} Stimmst du nicht zu, gelten für dich die bisherigen weiter. Wir können dein Konto dann aber mit zwei Wochen Frist kündigen.',
    accept: 'Zustimmen',
    done: 'Danke. Gespeichert.',
    row: 'Neue Nutzungsbedingungen',
    rowHint: 'Ansehen und zustimmen',
  },
  counting: {
    label: 'Nutzung mitzählen',
    hint: 'Zählt dieses Gerät mit, wenn wir schauen, wie viele mitda nutzen und was oft geöffnet wird. Aus: Es meldet sich nicht mehr, und wir löschen seinen Eintrag.',
  },
  data: {
    row: 'Meine Daten',
    rowHint: 'Alles zu deinem Konto als Datei',
    title: 'Deine Daten.',
    body: 'Eine Datei mit allem, was mitda zu deinem Konto gespeichert hat: Profil, Pläne und Stimmen, Listen, Runden, Deals und mehr. Lesbar für dich und für andere Dienste.',
    get: 'Datei holen',
    saved: 'Die Datei liegt in deinen Downloads.',
    limit: 'Für heute reicht’s. Morgen kannst du die Datei wieder holen.',
    file: 'mitda-meine-daten',
  },
};

export const en: typeof de = {
  terms: {
    title: 'New terms of use.',
    changed: 'We have revised the terms of use.',
    body: '%{changed} If you don’t agree, the previous ones keep applying to you. We may then close your account with two weeks’ notice.',
    accept: 'Agree',
    done: 'Thanks. Saved.',
    row: 'New terms of use',
    rowHint: 'Read and agree',
  },
  counting: {
    label: 'Count my usage',
    hint: 'Counts this device when we look at how many people use mitda and what gets opened most. Off: it stops reporting in, and we delete its entry.',
  },
  data: {
    row: 'My data',
    rowHint: 'Everything about your account as a file',
    title: 'Your data.',
    body: 'One file with everything mitda has stored about your account: profile, plans and votes, lists, rounds, deals and more. Readable for you and for other services. Its labels are in German.',
    get: 'Get the file',
    saved: 'The file is in your downloads.',
    limit: 'That’s enough for today. You can get the file again tomorrow.',
    file: 'mitda-my-data',
  },
};
