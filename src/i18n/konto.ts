// Owner: accounts. The Konto tab since 1.47 (mock-up docs/design/mockups/konto-rework.html): you, "Dein Revier", the four
// doors and their pages, the sheets. Older Konto strings stay under `account`, `settings`, `signIns` and `privacy`.
export const de = {
  // Under the name. `month` is a month's name, with the year when it is not this one.
  since: 'Seit %{month} dabei',
  sinceToday: 'Seit heute dabei',
  editInterests: 'Ändern',
  interestsLabel: 'Interessen ändern',
  // A venue person's way into the dashboard, first on the page.
  placeHint: { one: '%{name}', other: '%{name} und %{count} weitere' },
  placeAdmin: 'Admin',
  // The sign-in card of a guest whose phone already holds plans: their own reason to sign in.

  // The one question at a time, above "Dein Revier". Closed with the X, back with "Hinweise wieder zeigen".
  ask: {
    home: { title: 'Wo ist Zuhause?', body: 'Dann steht bei jedem Event deine letzte Bahn.', action: 'Eintragen' },
    close: 'Nicht jetzt',
  },

  revier: {
    title: 'Dein Revier',
    places: { one: '1 Ort', other: '%{count} Orte' },
    nights: { one: '1 Abend', other: '%{count} Abende' },
    deals: { one: '1 Gruppendeal', other: '%{count} Gruppendeals' },
    all: 'Alle %{count}',
    // A place row's second line: the last event there, else the last night. `day` is "Sa." within a week, else "Sa., 22. Nov.".
    last: 'Zuletzt: %{title}, %{day}',
    lastDay: 'Zuletzt am %{day}',
    // With "heute" or "gestern" instead of a date.
    lastWord: 'Zuletzt %{day}',
    today: 'heute',
    yesterday: 'gestern',
    loved: 'War super',
    empty: 'Hier landet jeder Ort, an dem du warst, mit dem, was dort los war.',
    emptyAction: 'Was geht heute?',
    // Under the skyline: one window lights up per place.
    reach: '%{count} von %{total} Orten. Da geht noch was.',
    reachNone: 'Noch alles dunkel. %{total} Orte warten.',
    reachAll: 'Alle %{total} Orte. Respekt.',
  },

  // The doors on Konto and the titles of their pages.
  you: 'Für dich',
  youBlock: 'Du',
  usBlock: 'mitda',
  youHint: 'Interessen, Alter, Zuhause',
  youNote: 'Daraus wird dein „Für dich“ in Entdecken.',
  youAge: '%{age} Jahre',
  homeNote: 'Zuhause bleibt auf diesem Handy.',
  push: 'Mitteilungen',
  mails: 'Mails',
  mailsHint: 'Was wir dir schicken',
  pushAll: 'Alle an',
  pushNone: 'Alle aus',
  pushSome: '%{on} von %{all} an',
  pushOff: 'Am Handy ausgeschaltet',
  pushGuest: 'Gibt es mit Konto',
  // Signed out, on Konto's stage under "Bist du mitda?": one line (or who invited you), what an account gets you,
  // and under the buttons the third way in as one sentence: `guestMailPre` + `guestMail` (the link) + `guestMailPost`.
  guestSub: 'Mit Konto geht mehr. Kostenlos.',
  guestBy: '%{name} ist schon mitda.',
  guestKeep: 'Pläne und Abstimmungen behalten',
  guestHear: 'Bescheid kriegen, wenn sich was ändert',
  guestDeals: 'Gruppen-Deals einlösen',
  guestMailPre: 'oder ',
  guestMail: 'mit E-Mail',
  guestMailPost: ', ohne Passwort',
  pushOffTitle: 'Dein Handy lässt mitda nichts schicken.',
  pushOffBody: 'Die Schalter bleiben, wie sie sind.',
  pushAllow: 'Am Handy erlauben',
  app: 'App',
  // Look and language both follow the phone: one line, not "System · System".
  appSystem: 'Aussehen und Sprache wie dein Handy',
  data: 'Konto & Daten',
  dataWays: 'So kommst du rein',

  language: {
    title: 'Deutsch oder English?',
    body: 'mitda startet dafür kurz neu.',
    // The first visit's question, where nothing restarts unless the other language is picked.
    later: 'Ändern kannst du das jederzeit.',
    phone: 'Wie dein Handy',
    browser: 'Wie dein Browser',
  },

  // The name sheet's title follows the field.
  nameBody: 'So sehen dich deine Crew und alle, mit denen du abstimmst.',
  interestsTitle: 'Worauf hast du Bock?',
  interestsAll: 'Einfach alles zeigen',
  // %{email}: the address or the provider this account is signed in with.
  signOutAs: 'Du bist mit %{email} angemeldet. Pläne, Crew und alles Gemerkte sind wieder da, sobald du dich anmeldest. Dein Zuhause vergisst dieses Handy.',
  // "Konto löschen?": what is gone, as a list.
  gone: {
    body: 'Das geht sofort und nicht zurück. Weg sind:',
    crew: 'Deine Crew: %{names}',
    crewMore: { one: 'Deine Crew: %{names} und noch jemand', other: 'Deine Crew: %{names} und %{count} weitere' },
    plans: 'Deine Pläne, Stimmen und Deal-Codes',
    saved: 'Alles Gemerkte und wem du folgst',
    revier: 'Dein Revier: %{summary}',
    rounds: { one: 'Deine Runde fällt aus. Wer dabei war, bekommt Bescheid.', other: 'Deine %{count} Runden fallen aus. Wer dabei war, bekommt Bescheid.' },
  },

  feedback: {
    title: 'Sag’s uns.',
    kind: { missing: 'Fehlt was', annoying: 'Nervt was', love: 'Feier ich', wrong: 'Stimmt was nicht' },
    label: 'Was genau?',
    send: 'Abschicken',
    note: 'Kommt direkt bei uns beiden an. Version und Handy schicken wir mit.',
    noteAccount: 'Kommt direkt bei uns beiden an. Wir antworten an deine Anmelde-Adresse.',
    done: 'Danke. Ist angekommen.',
    missing: 'Schreib kurz, worum es geht.',
    limit: 'Gerade kommt zu viel auf einmal. Schreib uns an %{mail}.',
  },
  // The toast after a change in Konto: what happened, then what it changes.
  saved: {
    name: 'Gespeichert. So sehen dich jetzt deine Leute.',
    interests: 'Gespeichert. Entdecken zeigt dir jetzt mehr davon.',
    signedOut: 'Abgemeldet. Anmelden geht jederzeit wieder.',
    deleted: 'Konto gelöscht. Alter und Zuhause sind auch von diesem Handy weg.',
    back: 'Da bist du wieder, %{name}.',
    backPlain: 'Da bist du wieder.',
  },
};

export const en: typeof de = {
  since: 'With us since %{month}',
  sinceToday: 'With us since today',
  editInterests: 'Change',
  interestsLabel: 'Change interests',
  placeHint: { one: '%{name}', other: '%{name} and %{count} more' },
  placeAdmin: 'Admin',

  ask: {
    home: { title: 'Where is home?', body: 'Then every event shows your last ride back.', action: 'Add' },
    close: 'Not now',
  },

  revier: {
    title: 'Your turf',
    places: { one: '1 place', other: '%{count} places' },
    nights: { one: '1 night', other: '%{count} nights' },
    deals: { one: '1 group deal', other: '%{count} group deals' },
    all: 'All %{count}',
    last: 'Last: %{title}, %{day}',
    lastDay: 'Last time on %{day}',
    lastWord: 'Last time %{day}',
    today: 'today',
    yesterday: 'yesterday',
    loved: 'Was great',
    empty: 'Every place you have been to lands here, with what was on.',
    emptyAction: 'What’s on today?',
    reach: '%{count} of %{total} places. More to go.',
    reachNone: 'All dark so far. %{total} places are waiting.',
    reachAll: 'All %{total} places. Respect.',
  },

  you: 'For you',
  youBlock: 'You',
  usBlock: 'mitda',
  youHint: 'Interests, age, home',
  youNote: 'This shapes your “For you” in Discover.',
  youAge: '%{age} years',
  homeNote: 'Home stays on this phone.',
  push: 'Notifications',
  mails: 'Mails',
  mailsHint: 'What we send you',
  pushAll: 'All on',
  pushNone: 'All off',
  pushSome: '%{on} of %{all} on',
  pushOff: 'Switched off on your phone',
  pushGuest: 'Comes with an account',
  guestSub: 'An account gets you more. Free.',
  guestBy: '%{name} is already in.',
  guestKeep: 'Keep your plans and votes',
  guestHear: 'Hear about it when something changes',
  guestDeals: 'Claim group deals',
  guestMailPre: 'or ',
  guestMail: 'use email',
  guestMailPost: ', no password',
  pushOffTitle: 'Your phone doesn’t let mitda send anything.',
  pushOffBody: 'The switches stay as they are.',
  pushAllow: 'Allow on your phone',
  app: 'App',
  appSystem: 'Look and language follow your phone',
  data: 'Account & data',
  dataWays: 'How you get in',

  language: {
    title: 'English or Deutsch?',
    body: 'mitda restarts briefly to switch.',
    later: 'You can change this any time.',
    phone: 'Same as your phone',
    browser: 'Same as your browser',
  },

  nameBody: 'This is how your crew and everyone you vote with see you.',
  interestsTitle: 'What are you up for?',
  interestsAll: 'Just show everything',
  signOutAs: 'You are signed in with %{email}. Plans, crew and saved things are back as soon as you sign in. This phone forgets your home.',
  gone: {
    body: 'This happens right away and can’t be undone. Gone are:',
    crew: 'Your crew: %{names}',
    crewMore: { one: 'Your crew: %{names} and one more', other: 'Your crew: %{names} and %{count} more' },
    plans: 'Your plans, votes and deal codes',
    saved: 'Everything saved and who you follow',
    revier: 'Your turf: %{summary}',
    rounds: { one: 'Your round is off. Whoever was in it is told.', other: 'Your %{count} rounds are off. Whoever was in them is told.' },
  },

  feedback: {
    title: 'Tell us.',
    kind: { missing: 'Something’s missing', annoying: 'Something’s annoying', love: 'Love this', wrong: 'Something’s wrong' },
    label: 'What exactly?',
    send: 'Send',
    note: 'Goes straight to the two of us. Version and phone are sent along.',
    noteAccount: 'Goes straight to the two of us. We answer to your sign-in address.',
    done: 'Thanks. Got it.',
    missing: 'Write a line about what it is.',
    limit: 'Too much coming in right now. Write to us at %{mail}.',
  },
  saved: {
    name: 'Saved. That’s how your people see you now.',
    interests: 'Saved. Discover shows you more of it now.',
    signedOut: 'Signed out. Sign in again any time.',
    deleted: 'Account deleted. Age and home are gone from this phone too.',
    back: 'There you are again, %{name}.',
    backPlain: 'There you are again.',
  },
};
