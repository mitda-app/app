// What the legal texts promise guests, in the app (docs/tech/LEGAL.md): consent to changed Nutzungsbedingungen, the
// counting switch in Einstellungen, and "Meine Daten" in Konto.
export const de = {
  terms: {
    // `name`: ", Lena", or nothing (convex/lib/terms.ts `comma`).
    title: 'Kurz dein Okay%{name}.',
    body: 'Wir haben unsere Nutzungsbedingungen geändert.',
    lastTitle: 'Dein Okay fehlt noch%{name}.',
    lastBody: 'Am %{date} ist es so weit.',
    new: 'Neu in den Nutzungsbedingungen',
    agree: 'Gib uns dein Okay, dann läuft dein Konto einfach weiter.',
    // It ends the contract: never soften or drop it (docs/tech/LEGAL.md "Consent to changed terms").
    without: 'Fehlt es dann noch, kündigen wir den Vertrag zu deinem Konto zu diesem Tag, und es pausiert. Gelöscht wird nichts.',
    accept: 'Zustimmen',
    done: 'Danke%{name}. Weiter geht’s.',
    row: 'Neue Nutzungsbedingungen',
    rowHint: 'Ansehen und zustimmen',
    // /terms-due: the notice period ended without a yes.
    dueTitle: 'Kurz Pause%{name}.',
    dueBody: 'Dein Konto wartet auf dein Okay zu den neuen Nutzungsbedingungen. Deine Crew und was du dir gemerkt hast, sind noch da.',
    dueWays: 'Lieber nicht?',
    dueHint: 'Gelöscht wird nichts, solange du es nicht selbst tust.',
    dueGuest: 'Ohne Konto weiter',
    dueGuestHint: 'Stöbern und abstimmen geht auch so',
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
    title: 'Your quick okay%{name}.',
    body: 'We changed our terms of use.',
    lastTitle: 'We still need your okay%{name}.',
    lastBody: 'The new terms apply from %{date}.',
    new: 'New in the terms of use',
    agree: 'Give us your okay, and your account simply goes on.',
    without: 'Without it by then, we end the contract for your account on that day, and it pauses. Nothing gets deleted.',
    accept: 'Agree',
    done: 'Thanks%{name}. On we go.',
    row: 'New terms of use',
    rowHint: 'Read and agree',
    dueTitle: 'A quick break%{name}.',
    dueBody: 'Your account is waiting for your okay to the new terms of use. Your crew and what you saved are still there.',
    dueWays: 'Rather not?',
    dueHint: 'Nothing gets deleted unless you do it yourself.',
    dueGuest: 'Go on without an account',
    dueGuestHint: 'Looking around and voting works like that too',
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
