import type { HelpArticle } from '../types.ts';

export const account: readonly HelpArticle[] = [
  {
    slug: 'notifications',
    topic: 'account',
    words: 'push benachrichtigung ausschalten einschalten kommt nicht turn off notification stumm wochenend-drop',
    to: '/notifications',
    next: ['recommendations', 'last-ride-home'],
    de: {
      title: 'Wie schalte ich Mitteilungen an oder aus?',
      short: 'In der App unter „Konto“, „Mitteilungen“. Jede Art hat ihren eigenen Schalter.',
      body: [
        {
          kind: 'look',
          title: 'Es kommt nichts an?',
          rows: [
            ['Am Handy erlauben', 'Dein Handy lässt Mitteilungen von mitda nicht durch.', 'Tipp darauf und erlaub sie in den Handy-Einstellungen.'],
            ['Der Schalter ist aus', 'Du hast genau diese Art abgeschaltet.', 'Schalt sie unter *Konto*, *Mitteilungen* wieder ein.'],
            ['Du bist abgemeldet', 'Ohne Konto wissen wir nicht, wem wir schreiben sollen.', 'Meld dich an.'],
            ['Du hast nur den Browser', 'Dort gibt es keine Mitteilungen.', 'Das Wichtigste zu deinen Plänen kommt dann per Mail.'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Was ist der Wochenend-Drop?', 'Unsere Tipps fürs Wochenende, immer donnerstags. Er ist aus, bis du ihn einschaltest.'],
            ['Wie bestelle ich die Mails ab?', 'Über den Link in der Mail oder unter *Konto*, *Mails*.'],
          ],
        },
      ],
      cta: { title: 'Nur hören, was dich angeht.', line: 'Jede Art einzeln an oder aus.', label: 'Zu den Mitteilungen' },
    },
    en: {
      title: 'How do I turn notifications on or off?',
      short: 'In the app under “Account”, “Notifications”. Each kind has its own switch.',
      body: [
        {
          kind: 'look',
          title: 'Nothing arrives?',
          rows: [
            ['Allow on your phone', 'Your phone doesn’t let notifications from mitda through.', 'Tap it and allow them in your phone’s settings.'],
            ['The switch is off', 'You turned off exactly this kind.', 'Turn it back on under *Account*, *Notifications*.'],
            ['You’re signed out', 'Without an account we don’t know who to write to.', 'Sign in.'],
            ['You only have the browser', 'There are no notifications there.', 'The essentials about your plans come by email then.'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['What is the Weekend Drop?', 'Our tips for the weekend, every Thursday. It’s off until you switch it on.'],
            ['How do I unsubscribe from the emails?', 'Through the link in the email or under *Account*, *Mails*.'],
          ],
        },
      ],
      cta: { title: 'Only hear what matters to you.', line: 'Each kind on or off by itself.', label: 'To notifications' },
    },
  },
  {
    slug: 'recommendations',
    topic: 'account',
    words: 'interessen vorschläge weniger davon ausblenden interests tips hide algorithm für dich',
    to: '/for-you',
    next: ['surprise-me', 'my-data'],
    de: {
      title: 'Wie bekomme ich bessere Vorschläge?',
      short: 'Sag mitda, was du magst und was nicht. Beides steht unter „Konto“, „Für dich“.',
      body: [
        {
          kind: 'look',
          title: 'Du sagst, wo’s langgeht.',
          rows: [
            ['Mehr davon', 'Mit deinen Interessen sortiert sich, was in *Entdecken* oben steht.', 'Wähl sie unter *Konto*, *Für dich* aus.'],
            ['Weniger davon', 'Ein Vorschlag passt gar nicht zu dir.', 'Öffne ihn, tipp auf die drei Punkte und dann auf *Weniger davon*.'],
            ['Warum sehe ich das?', 'Du willst wissen, woher ein Tipp kommt.', 'Halt ihn gedrückt. Dann steht es da.'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Verpasse ich dann was?', 'Nein. Liste, Karte und Suche bleiben immer vollständig. Es ändert sich nur, was ganz oben steht.'],
            ['Kann man sich in die Tipps einkaufen?', 'Nein. Bezahltes ist als Anzeige markiert.'],
            ['Geändert und bereut?', 'Unter *Konto*, *Für dich* nimmst du alles wieder zurück.'],
          ],
        },
      ],
      cta: { title: 'Worauf hast du Bock?', line: 'Ein paar Interessen reichen.', label: 'Interessen wählen' },
    },
    en: {
      title: 'How do I get better suggestions?',
      short: 'Tell mitda what you like and what you don’t. Both are under “Account”, “For you”.',
      body: [
        {
          kind: 'look',
          title: 'You call the shots.',
          rows: [
            ['More of this', 'Your interests decide what’s at the top of *Discover*.', 'Choose them under *Account*, *For you*.'],
            ['Less of this', 'A suggestion doesn’t suit you at all.', 'Open it, tap the three dots and then *Less of this*.'],
            ['Why am I seeing this?', 'You want to know where a tip comes from.', 'Press and hold it. Then it tells you.'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Will I miss anything?', 'No. List, map and search always stay complete. Only what’s at the top changes.'],
            ['Can anyone buy a place in the tips?', 'No. Paid content is marked as an ad.'],
            ['Changed it and regret it?', 'You can take everything back under *Account*, *For you*.'],
          ],
        },
      ],
      cta: { title: 'What are you into?', line: 'A few interests are enough.', label: 'Choose interests' },
    },
  },
  {
    slug: 'change-account',
    topic: 'account',
    words: 'name ändern email ändern bild profilbild sprache englisch change name picture language english abmelden sign out',
    to: '/account',
    early: true,
    next: ['sign-in', 'delete-account'],
    de: {
      title: 'Wie ändere ich Name, Sprache oder Anmeldung?',
      short: 'Alles unter „Konto“. Den Namen änderst du, indem du ihn antippst.',
      body: [
        {
          kind: 'table',
          title: 'Wo steht was?',
          heads: ['Unter „Konto“'],
          rows: [
            ['Name', 'Tipp ihn ganz oben an'],
            ['Sprache', '*App*, *Sprache*'],
            ['Apple oder Google dazu', '*Konto & Daten*, *Weitere Anmeldung hinzufügen*'],
            ['Abmelden', '*Konto & Daten*, *Abmelden*'],
          ],
        },
        { kind: 'notes', notes: [['Kann ich meine E-Mail-Adresse ändern?', 'Nein, die eines Kontos bleibt, wie sie ist.'], ['Kann ich ein eigenes Bild nehmen?', 'Nein. Deins ergibt sich aus dem Namen.'], ['Welche Sprachen gibt es?', 'Deutsch und Englisch. Auf der Website wechselst du auch ganz unten auf der Seite.']] },
      ],
      cta: { title: 'Passt alles?', line: 'Dein Name ist der, den deine Leute sehen.', label: 'Zum Konto' },
    },
    en: {
      title: 'How do I change my name, language or sign-in?',
      short: 'All under “Account”. To change your name, tap it.',
      body: [
        {
          kind: 'table',
          title: 'Where is what?',
          heads: ['Under “Account”'],
          rows: [
            ['Name', 'Tap it at the top'],
            ['Language', '*App*, *Language*'],
            ['Add Apple or Google', '*Account & data*, *Add another sign-in*'],
            ['Sign out', '*Account & data*, *Sign out*'],
          ],
        },
        { kind: 'notes', notes: [['Can I change my email address?', 'No, an account’s address stays as it is.'], ['Can I use my own picture?', 'No. Yours follows from your name.'], ['Which languages are there?', 'German and English. On the website you can also switch at the very bottom of the page.']] },
      ],
      cta: { title: 'All good?', line: 'Your name is the one your people see.', label: 'To your account' },
    },
  },
  {
    slug: 'my-data',
    topic: 'account',
    words: 'datenschutz dsgvo auskunft export gdpr privacy download daten herunterladen',
    to: '/my-data',
    early: true,
    read: '/legal/privacy',
    next: ['delete-account', 'recommendations'],
    de: {
      title: 'Was weiß mitda über mich, und wie bekomme ich meine Daten?',
      short: 'Du bekommst alles, was an deinem Konto hängt, als Datei. Dafür musst du niemandem schreiben.',
      body: [
        {
          kind: 'steps',
          title: 'So bekommst du sie.',
          steps: [
            { title: 'Öffnen', text: 'Geh auf *Konto*, *Konto & Daten* und dann auf *Meine Daten*.' },
            { title: 'Mitnehmen', text: 'Ein Tipp, und die Datei gehört dir.', see: { kind: 'button', label: 'Datei holen', to: '/my-data' } },
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Verkauft ihr Daten?', 'Nein. Und fremde Tracker gibt es bei uns nicht.'],
            ['Wo liegen meine Daten?', 'Auf unserem Server in Deutschland.'],
            ['Zählt ihr mit, was ich mache?', 'Nur anonym. Auch das schaltest du unter *Konto*, *App* aus.'],
            ['Und wo ich bin?', 'Beim Aktivieren eines Deals prüfen wir einmal, dass du da bist. Gespeichert wird das nicht.'],
          ],
        },
      ],
      cta: { title: 'Es sind deine Daten.', line: 'Hol sie dir, wann du willst.', label: 'Zu deinen Daten' },
    },
    en: {
      title: 'What does mitda know about me, and how do I get my data?',
      short: 'You get everything tied to your account as a file. You don’t have to write to anyone for it.',
      body: [
        {
          kind: 'steps',
          title: 'How to get it.',
          steps: [
            { title: 'Open it', text: 'Go to *Account*, *Account & data* and then *My data*.' },
            { title: 'Take it with you', text: 'One tap and the file is yours.', see: { kind: 'button', label: 'Get the file', to: '/my-data' } },
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Do you sell data?', 'No. And there are no third-party trackers.'],
            ['Where is my data?', 'On our server in Germany.'],
            ['Do you count what I do?', 'Only anonymously. You can switch that off too, under *Account*, *App*.'],
            ['And where I am?', 'When you activate a deal, we check once that you’re there. That isn’t stored.'],
          ],
        },
      ],
      cta: { title: 'It’s your data.', line: 'Get it whenever you like.', label: 'To your data' },
    },
  },
  {
    slug: 'delete-account',
    topic: 'account',
    words: 'konto löschen kündigen account entfernen remove close daten löschen delete data',
    to: '/account-data',
    early: true,
    next: ['my-data', 'notifications'],
    de: {
      title: 'Wie lösche ich mein Konto?',
      short: 'In der App oder im Browser, sofort und ohne Rückfrage per Mail. Es lässt sich nicht rückgängig machen.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Anmelden', text: 'Öffne dann *Konto*, *Konto & Daten*.' },
            { title: 'Ganz nach unten', text: 'Tipp dort auf *Konto löschen*.' },
            { title: 'Bestätigen', text: 'In der App hältst du den Knopf gedrückt. Im Browser tippst du auf *Endgültig löschen*.' },
          ],
        },
        {
          kind: 'table',
          title: 'Was ist weg, was bleibt?',
          heads: ['Weg', 'Bleibt ohne deinen Namen'],
          rows: [
            ['Anmeldungen und Stimmen', '+', '-'],
            ['Crew und Runden', '+', '-'],
            ['Gemerktes und wem du folgst', '+', '-'],
            ['Pläne und Einladungen, die andere noch brauchen', '-', 'bis sie von selbst gelöscht werden'],
            ['Eingelöste Deals', '-', 'nur gezählt, ohne Verbindung zu dir'],
          ],
        },
        { kind: 'watch', icon: 'store', title: 'Du leitest das Team eines Places?', text: 'Bist du dort als Letzte:r Inhaber:in, gib die Rolle vorher weiter.' },
        {
          kind: 'notes',
          notes: [
            ['Du kommst nicht mehr ins Konto?', 'Schreib uns von der Adresse, mit der du dich angemeldet hast.'],
            ['Nerven dich nur die Mitteilungen?', 'Die kannst du einzeln abschalten und das Konto behalten.'],
          ],
        },
      ],
      cta: { title: 'Willst du deine Daten vorher mitnehmen?', line: 'Beides geht auf derselben Seite.', label: 'Zu Konto & Daten' },
    },
    en: {
      title: 'How do I delete my account?',
      short: 'In the app or in the browser, right away and without an email back and forth. It can’t be undone.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Sign in', text: 'Then open *Account*, *Account & data*.' },
            { title: 'Scroll to the bottom', text: 'Tap *Delete account* there.' },
            { title: 'Confirm', text: 'In the app you hold the button. In the browser you tap *Delete for good*.' },
          ],
        },
        {
          kind: 'table',
          title: 'What’s gone, what stays?',
          heads: ['Gone', 'Stays without your name'],
          rows: [
            ['Sign-ins and votes', '+', '-'],
            ['Crew and rounds', '+', '-'],
            ['What you saved and whom you follow', '+', '-'],
            ['Plans and invitations others still need', '-', 'until they’re deleted by themselves'],
            ['Redeemed deals', '-', 'only counted, with no link to you'],
          ],
        },
        { kind: 'watch', icon: 'store', title: 'Do you run a Place’s team?', text: 'If you’re its last owner, hand the role over first.' },
        {
          kind: 'notes',
          notes: [
            ['Can’t get into your account any more?', 'Write to us from the address you signed in with.'],
            ['Is it just the notifications?', 'You can switch them off one by one and keep the account.'],
          ],
        },
      ],
      cta: { title: 'Want to take your data with you first?', line: 'Both are on the same page.', label: 'To Account & data' },
    },
  },
];
