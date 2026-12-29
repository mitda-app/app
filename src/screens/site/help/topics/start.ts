import type { HelpArticle } from '../types.ts';

export const start: readonly HelpArticle[] = [
  {
    slug: 'get-the-app',
    topic: 'start',
    words: 'installieren download laden app store google play iphone android kosten preis abo price subscription install',
    to: '/get',
    early: true,
    next: ['no-account', 'start-a-vote'],
    de: {
      title: 'Wo bekomme ich mitda, und was kostet es?',
      short: 'Nichts. mitda ist kostenlos, ohne Abo und ohne Testphase. Alle Wege zur App stehen auf mitda.de/get.',
      body: [
        {
          kind: 'table',
          title: 'App oder Browser?',
          heads: ['Browser', 'App'],
          best: 1,
          rows: [
            ['Events und Places finden', '+', '+'],
            ['Pläne teilen und abstimmen', '+', '+'],
            ['Bescheid, wenn sich etwas tut', 'per Mail, mit Konto', '+'],
            ['Erinnerung an die letzte Bahn', '-', '+'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Noch nicht für dein Handy da?', 'Trag auf mitda.de/get deine Adresse ein. Du bekommst genau eine Mail, wenn es so weit ist.'],
            ['Brauchen meine Leute die App?', 'Nein. Abstimmen und auf Einladungen antworten geht immer im Browser.'],
          ],
        },
      ],
      cta: { title: 'Hol dir mitda.', line: 'Kostenlos und ohne Abo.', label: 'mitda holen' },
    },
    en: {
      title: 'Where do I get mitda, and what does it cost?',
      short: 'Nothing. mitda is free, with no subscription and no trial. Every way to the app is on mitda.de/get.',
      body: [
        {
          kind: 'table',
          title: 'App or browser?',
          heads: ['Browser', 'App'],
          best: 1,
          rows: [
            ['Find events and Places', '+', '+'],
            ['Share plans and vote', '+', '+'],
            ['Hear when something happens', 'by email, with an account', '+'],
            ['Reminder for the last ride', '-', '+'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Not on your phone yet?', 'Leave your address on mitda.de/get. You get exactly one email when it is.'],
            ['Do my people need the app?', 'No. Voting and answering invitations always works in the browser.'],
          ],
        },
      ],
      cta: { title: 'Get mitda.', line: 'Free, with no subscription.', label: 'Get mitda' },
    },
  },
  {
    slug: 'no-account',
    topic: 'start',
    words: 'anmelden registrieren gast login register guest sign up',
    to: '/account',
    next: ['sign-in', 'redeem-a-deal'],
    de: {
      title: 'Brauche ich ein Konto?',
      short: 'Zum Stöbern, Planen und Abstimmen nicht. Erst, wenn sich mitda etwas für dich merken soll.',
      body: [
        {
          kind: 'table',
          title: 'Was geht ohne, was mit?',
          heads: ['Ohne Konto', 'Mit Konto'],
          best: 1,
          rows: [
            ['Events und Places finden', '+', '+'],
            ['Pläne teilen und abstimmen', '+', '+'],
            ['Auf Einladungen antworten', '+', '+'],
            ['Überrasch mich', '+', '+'],
            ['Letzte Bahn nach Hause', '+', '+'],
            ['Gruppen-Deals sichern', '-', '+'],
            ['Merken und folgen', '-', '+'],
            ['Selbst einladen', '-', '+'],
            ['Crew und offene Runden', '-', '+'],
            ['Mitteilungen', '-', '+'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Was kostet das Konto?', 'Nichts. Kein Abo, keine Testphase.'],
            ['Noch ein Passwort?', 'Nein. Du meldest dich mit Apple, Google oder deiner E-Mail-Adresse an.'],
            ['Muss ich mich jetzt entscheiden?', 'Nein. Fehlt das Konto, fragt mitda in dem Moment danach.'],
            ['Und wenn ich es nicht mehr will?', 'Du löschst es selbst unter *Konto*, *Konto & Daten*. Sofort, ohne uns zu schreiben.'],
          ],
        },
      ],
      cta: { title: 'Mit Konto geht mehr.', line: 'Kostenlos und ohne Passwort.', label: 'Konto erstellen' },
    },
    en: {
      title: 'Do I need an account?',
      short: 'Not for browsing, planning and voting. Only when mitda should remember something for you.',
      body: [
        {
          kind: 'table',
          title: 'What works without, what with?',
          heads: ['No account', 'Account'],
          best: 1,
          rows: [
            ['Find events and Places', '+', '+'],
            ['Share plans and vote', '+', '+'],
            ['Answer invitations', '+', '+'],
            ['Surprise me', '+', '+'],
            ['Last ride home', '+', '+'],
            ['Claim group deals', '-', '+'],
            ['Save and follow', '-', '+'],
            ['Send your own invitations', '-', '+'],
            ['Crew and open rounds', '-', '+'],
            ['Notifications', '-', '+'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['What does the account cost?', 'Nothing. No subscription, no trial.'],
            ['Yet another password?', 'No. You sign in with Apple, Google or your email address.'],
            ['Do I have to decide now?', 'No. If you need one, mitda asks at that moment.'],
            ['And if I don’t want it any more?', 'You delete it yourself under *Account*, *Account & data*. Right away, without writing to us.'],
          ],
        },
      ],
      cta: { title: 'More works with an account.', line: 'Free and without a password.', label: 'Create an account' },
    },
  },
  {
    slug: 'sign-in',
    topic: 'start',
    words: 'login einloggen passwort password apple google email code registrieren konto erstellen',
    to: '/account',
    early: true,
    next: ['no-sign-in-mail', 'no-account'],
    de: {
      title: 'Wie melde ich mich an?',
      short: 'Mit Apple, mit Google oder mit deiner E-Mail-Adresse. Ein Passwort gibt es nicht.',
      body: [
        {
          kind: 'steps',
          title: 'Mit E-Mail.',
          steps: [
            { title: 'Adresse eingeben', text: 'Öffne *Konto*, gib deine Adresse ein und tipp auf den Knopf.', see: { kind: 'button', label: 'Anmeldelink schicken' } },
            { title: 'Mail öffnen', text: 'Darin sind ein Link und ein 6-stelliger Code. Einer von beiden reicht.' },
            { title: 'Link antippen oder Code eintippen', text: 'Den Link öffnest du auf demselben Handy oder im selben Browser. Liest du die Mail woanders, nimm den Code.' },
          ],
        },
        {
          kind: 'table',
          title: 'Welche Anmeldung geht wo?',
          heads: ['iPhone', 'Android', 'Browser'],
          rows: [
            ['Apple', '+', '-', '+'],
            ['Google', '+', '+', '+'],
            ['E-Mail', '+', '+', '+'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Wie lange gelten Link und Code?', '10 Minuten und nur einmal. Danach schickst du dir einfach eine neue Mail.'],
            ['Kann ich später wechseln?', 'Ja. Unter *Konto*, *Konto & Daten* nimmst du mit *Weitere Anmeldung hinzufügen* Apple oder Google dazu.'],
          ],
        },
      ],
      cta: { title: 'Bist du mitda?', line: 'Anmelden dauert keine Minute.', label: 'Zur Anmeldung' },
    },
    en: {
      title: 'How do I sign in?',
      short: 'With Apple, with Google or with your email address. There is no password.',
      body: [
        {
          kind: 'steps',
          title: 'By email.',
          steps: [
            { title: 'Enter your address', text: 'Open *Account*, enter your address and tap the button.', see: { kind: 'button', label: 'Send sign-in link' } },
            { title: 'Open the email', text: 'It has a link and a 6-digit code. Either one is enough.' },
            { title: 'Tap the link or type the code', text: 'Open the link on the same phone or in the same browser. If you read the email somewhere else, use the code.' },
          ],
        },
        {
          kind: 'table',
          title: 'Which sign-in works where?',
          heads: ['iPhone', 'Android', 'Browser'],
          rows: [
            ['Apple', '+', '-', '+'],
            ['Google', '+', '+', '+'],
            ['Email', '+', '+', '+'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['How long are link and code valid?', '10 minutes, and they work once. After that, just send yourself a new email.'],
            ['Can I switch later?', 'Yes. *Add another sign-in* under *Account*, *Account & data* adds Apple or Google.'],
          ],
        },
      ],
      cta: { title: 'Are you mitda?', line: 'Signing in takes less than a minute.', label: 'Sign in' },
    },
  },
  {
    slug: 'no-sign-in-mail',
    topic: 'start',
    words: 'keine mail spam link abgelaufen funktioniert nicht code falsch login problem expired not working',
    to: '/account',
    early: true,
    next: ['sign-in', 'delete-account'],
    de: {
      title: 'Die Anmeldemail kommt nicht, oder der Link geht nicht.',
      short: 'Schau zuerst im Spam-Ordner nach. Meistens liegt sie dort, oder der Link wurde in einem anderen Browser geöffnet.',
      body: [
        {
          kind: 'look',
          title: 'Was ist bei dir los?',
          rows: [
            ['Keine Mail da', 'Oft landet sie in Spam oder Werbung.', 'Such dort nach „mitda“. Prüf dann, ob die Adresse stimmt. Wenn nicht: *Andere Adresse nehmen*.'],
            ['Der Link geht nicht', 'Er funktioniert nur in der App oder dem Browser, in dem du ihn angefordert hast.', 'Nimm den 6-stelligen Code aus derselben Mail und tipp ihn dort ein, wo du dich anmelden willst.'],
            ['Der Link ist abgelaufen', 'Link und Code gelten 10 Minuten und nur einmal.', 'Schick dir eine neue Mail. Es gilt immer die neueste.'],
            ['Der Code stimmt nicht', 'Nach 5 falschen Versuchen ist ein Code verbraucht.', 'Fordere eine neue Mail an und nimm den Code daraus.'],
            ['Die Adresse wird nicht angenommen', 'Wegwerfadressen nehmen wir nicht an.', 'Nimm die Adresse, die du wirklich liest.'],
          ],
        },
      ],
      cta: { title: 'Noch ein Versuch?', line: 'Klappt es dann immer noch nicht, schreib uns.', label: 'Zur Anmeldung' },
    },
    en: {
      title: 'The sign-in email doesn’t arrive, or the link doesn’t work.',
      short: 'Check your spam folder first. It’s usually there, or the link was opened in a different browser.',
      body: [
        {
          kind: 'look',
          title: 'What’s happening?',
          rows: [
            ['No email', 'It often ends up in spam or promotions.', 'Search there for “mitda”. Then check that the address is right. If not: *Use another address*.'],
            ['The link doesn’t work', 'It only works in the app or browser where you asked for it.', 'Take the 6-digit code from the same email and enter it where you want to sign in.'],
            ['The link has expired', 'Link and code are valid for 10 minutes and work once.', 'Send yourself a new email. The newest one counts.'],
            ['The code is wrong', 'After 5 wrong tries a code is used up.', 'Ask for a new email and use the code from that one.'],
            ['The address isn’t accepted', 'We don’t accept throwaway addresses.', 'Use an address you really read.'],
          ],
        },
      ],
      cta: { title: 'One more try?', line: 'If it still doesn’t work, write to us.', label: 'Sign in' },
    },
  },
  {
    slug: 'surprise-me',
    topic: 'start',
    words: 'idee vorschlag zufall keine ahnung idea random suggestion würfeln schütteln budget',
    to: '/surprise',
    next: ['start-a-vote', 'last-ride-home'],
    de: {
      title: 'Was macht „Überrasch mich“?',
      short: 'Es baut euch einen ganzen Abend. Du sagst, was euch wichtig ist, und mitda sucht aus, was dazu passt.',
      needs: [['person', 'Geht ohne Konto']],
      body: [
        {
          kind: 'time',
          title: 'Von keiner Ahnung zum Abend.',
          parts: [
            ['4 Angaben', 'von dir', 'Wie viele, wie teuer, ab wann und worauf ihr Lust habt.'],
            ['1 Abend', 'von mitda', 'Mit den Wegen dazwischen.'],
            ['Ein Link', 'an deine Leute', 'Sie sagen dir, ob sie dabei sind.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Öffnen', text: 'Du findest es in *Entdecken* und in *Pläne*.', see: { kind: 'button', label: 'Überrasch mich', to: '/surprise' } },
            { title: 'Sagen, was passt', text: 'Stell Gruppe, Budget, Beginn und Stimmung ein. Keine Ahnung? *Egal was* geht auch.' },
            { title: 'Neu mischen', text: 'Ein Stopp gefällt dir, der Rest nicht? Behalt ihn und tipp auf *Neu mischen*.' },
            { title: 'Leute fragen', text: 'Mit *Das machen wir* schickst du den Abend als Link herum.' },
          ],
        },
      ],
      cta: { title: 'Keine Idee für heute?', line: 'mitda hat eine.', label: 'Überrasch mich' },
    },
    en: {
      title: 'What does “Surprise me” do?',
      short: 'It builds a whole evening for you. You say what matters to you, and mitda picks what fits.',
      needs: [['person', 'Works without an account']],
      body: [
        {
          kind: 'time',
          title: 'From no idea to an evening.',
          parts: [
            ['4 answers', 'from you', 'How many, how expensive, from when and what you’re in the mood for.'],
            ['1 evening', 'from mitda', 'With the ways in between.'],
            ['One link', 'to your people', 'They tell you whether they’re in.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Open it', text: 'You’ll find it in *Discover* and in *Plans*.', see: { kind: 'button', label: 'Surprise me', to: '/surprise' } },
            { title: 'Say what fits', text: 'Set group, budget, start and mood. No idea? *Anything* works too.' },
            { title: 'Shuffle again', text: 'You like one stop but not the rest? Keep it and tap *Shuffle again*.' },
            { title: 'Ask your people', text: 'With *Let’s do this* you send the evening around as a link.' },
          ],
        },
      ],
      cta: { title: 'No idea for tonight?', line: 'mitda has one.', label: 'Surprise me' },
    },
  },
];
