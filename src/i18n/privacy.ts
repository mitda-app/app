// What the legal texts promise guests, in the app (docs/tech/LEGAL.md): consent to changed Nutzungsbedingungen, the
// counting switch in Einstellungen, and "Meine Daten" in Konto.
export const de = {
  terms: {
    title: 'Neue Nutzungs­bedingungen.',
    // `changed`: the newest version's own line (convex/legal.ts).
    body: '%{changed}\n\nDas gilt ab dem %{date}. Bitte stimm vorher zu. Sonst kündigen wir den Vertrag zu deinem Konto zu diesem Tag, und es pausiert. Gelöscht wird nichts.',
    accept: 'Zustimmen',
    done: 'Danke. Gespeichert.',
    row: 'Neue Nutzungsbedingungen',
    rowHint: 'Ansehen und zustimmen',
    // /terms-due: the notice period ended without a yes.
    dueTitle: 'Dein Konto macht Pause',
    dueBody: 'Unsere Nutzungsbedingungen haben sich geändert, und dein Okay fehlt noch. %{changed}\n\nStimm zu, und alles ist da wie vorher.',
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
    title: 'New terms of use.',
    body: '%{changed}\n\nThis applies from %{date}. Please agree before that. Otherwise we end the contract for your account on that day, and it pauses. Nothing gets deleted.',
    accept: 'Agree',
    done: 'Thanks. Saved.',
    row: 'New terms of use',
    rowHint: 'Read and agree',
    dueTitle: 'Your account is paused',
    dueBody: 'Our terms of use have changed, and we still need your okay. %{changed}\n\nAgree, and everything is back as it was.',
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
