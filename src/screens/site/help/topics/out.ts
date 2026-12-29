import type { HelpArticle } from '../types.ts';

export const out: readonly HelpArticle[] = [
  {
    slug: 'last-ride-home',
    topic: 'out',
    words: 'bahn bus zug nachtbus heimweg haltestelle erinnerung train tram night reminder verspätung delay',
    to: '/home',
    next: ['start-a-vote', 'open-rounds'],
    de: {
      title: 'Wie finde ich die letzte Bahn nach Hause?',
      short: 'Sie steht bei jedem Event und jedem Place unter „Wie komm ich heim?“. Du sagst nur einmal, wo zuhause ist.',
      needs: [['person', 'Geht ohne Konto'], ['map', 'Gilt in ganz Sachsen']],
      body: [
        {
          kind: 'time',
          title: 'So läuft dein Abend.',
          span: [30, 14, 22],
          parts: [
            ['23:36', 'mitda meldet sich', 'Etwa 30 Minuten, bevor du losmusst. Zeit für ein letztes Getränk und die Jacke.'],
            ['00:06', 'Du gehst los', 'Der Fußweg zur Haltestelle ist schon eingerechnet.'],
            ['00:12', 'Die letzte Bahn fährt', 'Und du sitzt drin.'],
          ],
        },
        {
          kind: 'steps',
          title: 'Einmal einrichten.',
          steps: [
            { title: 'Sag, wo zuhause ist', text: 'Tipp auf *Heimweg einrichten*. Adresse, Haltestelle oder Ort, alles geht.' },
            { title: 'Wähl, wann du loswillst', text: '*Jetzt*, *Zum Ende* des Events oder eine *Uhrzeit*.' },
            { title: 'Lass dich erinnern', text: 'Schalt in der App *Erinnere mich um …* ein. Danach musst du nicht mehr auf die Uhr schauen.' },
          ],
        },
        {
          kind: 'look',
          title: 'Wie sicher ist die Zeit?',
          rows: [
            ['Mit Echtzeit', 'Bekannte Verspätungen sind schon drin.', 'Schau kurz vorher noch mal, falls sich etwas ändert.'],
            ['Laut Fahrplan', 'Wir kennen nur den Plan. Eine Verspätung kann fehlen.', 'Sei ein paar Minuten früher da.'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Wer weiß, wo ich wohne?', 'Dein Zuhause bleibt auf deinem Handy. Nur solange eine Erinnerung läuft, kennt unser Server es auf etwa 100 Meter genau.'],
            ['Keine Verbindung gefunden?', 'Vielleicht dauert sie zu lange: Fahrten über 2,5 Stunden zeigen wir nicht.'],
          ],
        },
      ],
      cta: { title: 'Bleib bis zur letzten Bahn.', line: 'Einmal einrichten, dann steht sie bei jedem Event.', label: 'Heimweg einrichten' },
    },
    en: {
      title: 'How do I find the last ride home?',
      short: 'It’s on every event and every Place under “Getting home”. You only have to say once where home is.',
      needs: [['person', 'Works without an account'], ['map', 'Covers all of Saxony']],
      body: [
        {
          kind: 'time',
          title: 'This is your evening.',
          span: [30, 14, 22],
          parts: [
            ['23:36', 'mitda gets in touch', 'About 30 minutes before you have to leave. Time for a last drink and your jacket.'],
            ['00:06', 'You set off', 'The walk to the stop is already included.'],
            ['00:12', 'The last ride leaves', 'And you’re on it.'],
          ],
        },
        {
          kind: 'steps',
          title: 'Set it up once.',
          steps: [
            { title: 'Say where home is', text: 'Tap *Set up your way home*. An address, a stop or a town, anything works.' },
            { title: 'Choose when you want to leave', text: '*Now*, *At the end* of the event or a *Time*.' },
            { title: 'Get a reminder', text: 'In the app, switch on *Remind me at …*. After that you don’t have to watch the clock.' },
          ],
        },
        {
          kind: 'look',
          title: 'How reliable is the time?',
          rows: [
            ['Live', 'Known delays are already included.', 'Check again shortly before, in case something changes.'],
            ['Timetable', 'We only know the plan. A delay may be missing.', 'Be there a few minutes early.'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Who knows where I live?', 'Your home stays on your phone. Only while a reminder is on does our server know it, to within about 100 metres.'],
            ['No connection found?', 'It may take too long: we don’t show trips over 2.5 hours.'],
          ],
        },
      ],
      cta: { title: 'Stay until the last ride.', line: 'Set it up once and it’s on every event.', label: 'Set up your way home' },
    },
  },
  {
    slug: 'open-rounds',
    topic: 'out',
    words: 'allein leute kennenlernen mitkommen solo alone meet people runde',
    to: '/',
    next: ['crew', 'something-wrong'],
    de: {
      title: 'Ich bin allein. Wie komme ich zu einer Gruppe?',
      short: 'Bei manchen Events nehmen Gruppen Leute mit. Das heißt „Offene Runde“ und steht direkt beim Event.',
      needs: [['person', 'Konto mit Namen'], ['idCard', 'Ab 14']],
      body: [
        {
          kind: 'time',
          title: 'Von allein zu dabei.',
          parts: [
            ['Fragen', 'Du sagst, du kommst mit', 'Direkt beim Event.'],
            ['Ja', 'Die Gruppe entscheidet', 'Sie sagt Ja oder Nein.'],
            ['Treffen', 'Du weißt, wo und mit wem', 'Beides siehst du erst nach dem Ja.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Runde finden', text: 'Öffne ein Event und schau unter *Offene Runden*.' },
            { title: 'Anfragen', text: 'Die Gruppe bekommt deine Anfrage und antwortet.', see: { kind: 'button', label: 'Mitkommen' } },
            { title: 'Treffen', text: 'Nach einem Ja siehst du, wer dabei ist und wo ihr euch trefft.' },
          ],
        },
        { kind: 'watch', icon: 'shield', title: 'Du fühlst dich unwohl? Du musst nicht bleiben.', text: 'In der Runde findest du unter *Hilfe* Notrufnummern, und im Menü kannst du jemanden melden.' },
        {
          kind: 'notes',
          notes: [
            ['Keine Runde dabei?', 'Mach selbst eine auf: *Runde aufmachen* beim Event.'],
            ['Lieber allein los?', 'Der Filter *Auch solo* zeigt, wo das gut geht.'],
            ['Wer ist in der Runde?', 'Unter 18 und ab 18 bleiben unter sich.'],
          ],
        },
      ],
      cta: { title: 'Allein? Nicht lange.', line: 'Schau, bei welchen Events eine Runde offen ist.', label: 'Events entdecken' },
    },
    en: {
      title: 'I’m on my own. How do I find a group?',
      short: 'At some events, groups take people along. It’s called an “open round” and stands right with the event.',
      needs: [['person', 'Account with a name'], ['idCard', '14 and over']],
      body: [
        {
          kind: 'time',
          title: 'From alone to in.',
          parts: [
            ['Ask', 'You say you’d come along', 'Right on the event.'],
            ['Yes', 'The group decides', 'They say yes or no.'],
            ['Meet', 'You know where and with whom', 'You see both only after the yes.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Find a round', text: 'Open an event and look under *Open rounds*.' },
            { title: 'Ask to join', text: 'The group gets your request and answers.', see: { kind: 'button', label: 'Come along' } },
            { title: 'Meet up', text: 'After a yes you see who’s in and where you meet.' },
          ],
        },
        { kind: 'watch', icon: 'shield', title: 'Feeling uneasy? You don’t have to stay.', text: 'The round has emergency numbers under *Help*, and you can report someone in the menu.' },
        {
          kind: 'notes',
          notes: [
            ['No round there?', 'Open one yourself: *Open a round* on the event.'],
            ['Rather go alone?', 'The *Good solo* filter shows where that works well.'],
            ['Who’s in the round?', 'Under 18 and 18+ stay among themselves.'],
          ],
        },
      ],
      cta: { title: 'Alone? Not for long.', line: 'See which events have an open round.', label: 'Discover events' },
    },
  },
  {
    slug: 'crew',
    topic: 'out',
    words: 'freunde hinzufügen entfernen friends add remove unterwegs daheim blockieren block',
    to: '/crew',
    next: ['start-a-vote', 'open-rounds'],
    de: {
      title: 'Was ist meine Crew, und wer kommt da rein?',
      short: 'Die Leute, mit denen du wirklich losziehst. Rein kommt nur, wer Ja sagt.',
      needs: [['person', 'Beide brauchen ein Konto']],
      body: [
        {
          kind: 'table',
          title: 'Zwei Wege in die Crew.',
          heads: ['Ihr seid zusammen', 'Ihr habt abgestimmt'],
          rows: [
            ['Du tippst auf', 'Jemanden dazuholen', 'Fragen'],
            ['Dann', 'zeigst du den QR-Code oder schickst den Link', 'bekommt die Person deine Frage'],
            ['Crew seid ihr', 'nach *Bin dabei*', 'nach dem Ja'],
          ],
        },
        {
          kind: 'look',
          title: 'Was deine Crew von dir hört.',
          rows: [
            ['Ich bin heute unterwegs', 'Deine Crew sieht, dass du draußen bist.', 'Tipp es an, wenn du Lust auf Gesellschaft hast.'],
            ['Bin daheim', 'Alle, mit denen du unterwegs warst, wissen, dass du gut angekommen bist.', 'Tipp es an, sobald die Tür zu ist.'],
          ],
        },
        { kind: 'watch', icon: 'crew', title: 'Entfernen gilt für euch beide.', text: 'Und zwar für immer. Die andere Person hat dich dann auch nicht mehr in der Crew.' },
        {
          kind: 'notes',
          notes: [
            ['Jemand fehlt unter „Mitgestimmt“?', 'Unter 18 und ab 18 schlagen wir euch nicht gegenseitig vor. Mit QR-Code oder Link geht es trotzdem.'],
            ['Sieht meine Crew, was ich merke?', 'Das entscheidest du unter *Konto*, *Für dich*.'],
          ],
        },
      ],
      cta: { title: 'Mit wem ziehst du los?', line: 'QR-Code zeigen, fertig.', label: 'Zu deiner Crew' },
    },
    en: {
      title: 'What is my crew, and who gets in?',
      short: 'The people you actually go out with. Nobody gets in without a yes.',
      needs: [['person', 'You both need an account']],
      body: [
        {
          kind: 'table',
          title: 'Two ways into the crew.',
          heads: ['You’re together', 'You voted together'],
          rows: [
            ['You tap', 'Bring someone in', 'Ask'],
            ['Then', 'you show the QR code or send the link', 'the person gets your question'],
            ['You’re crew', 'after *I’m in*', 'after the yes'],
          ],
        },
        {
          kind: 'look',
          title: 'What your crew hears from you.',
          rows: [
            ['I’m out tonight', 'Your crew sees that you’re out.', 'Tap it when you feel like company.'],
            ['I’m home', 'Everyone you were out with knows you got home safely.', 'Tap it as soon as the door is shut.'],
          ],
        },
        { kind: 'watch', icon: 'crew', title: 'Removing counts for both of you.', text: 'And for good. The other person no longer has you in their crew either.' },
        {
          kind: 'notes',
          notes: [
            ['Someone missing under “Voted together”?', 'We don’t suggest under-18s and adults to each other. The QR code or link still works.'],
            ['Does my crew see what I save?', 'You decide that under *Account*, *For you*.'],
          ],
        },
      ],
      cta: { title: 'Who do you go out with?', line: 'Show the QR code, done.', label: 'To your crew' },
    },
  },
  {
    slug: 'something-wrong',
    topic: 'out',
    words: 'falsch fehler melden öffnungszeiten stimmt nicht report wrong illegal beschwerde person belästigung harassment',
    next: ['open-rounds', 'my-data'],
    de: {
      title: 'Etwas stimmt nicht. Wo melde ich das?',
      short: 'Direkt auf der Seite, um die es geht. Das dauert zehn Sekunden und geht ohne Konto.',
      body: [
        { kind: 'watch', icon: 'warning', title: 'Bist du in Gefahr?', text: 'Dann ruf zuerst an: 110 für die Polizei, 112 für den Rettungsdienst.' },
        {
          kind: 'steps',
          steps: [
            { title: 'Seite öffnen', text: 'Das Event, den Place oder die Einladung.' },
            { title: 'Drei Punkte antippen', text: 'Sie stehen oben. Wähl dort *Stimmt was nicht?*' },
            { title: 'Grund wählen', text: 'Such aus, was am besten passt, und schick es ab.', see: { kind: 'button', label: 'Melden' } },
          ],
        },
        {
          kind: 'look',
          title: 'Worum geht es?',
          rows: [
            ['Eine Angabe ist falsch', 'Zum Beispiel die Öffnungszeiten oder die Adresse.', 'Wähl den Grund. Wir prüfen es.'],
            ['Etwas ist verboten', 'Inhalte, die so nicht auf mitda stehen dürfen.', 'Wähl *Unangemessen oder illegal*. Mit deiner Adresse bekommst du unsere Entscheidung per Mail.'],
            ['Es geht um eine Person', 'Jemand aus einer Runde hat sich danebenbenommen.', 'Melde die Person im Menü der Runde. Sie erfährt nicht, von wem es kommt.'],
          ],
        },
      ],
    },
    en: {
      title: 'Something’s wrong. Where do I report it?',
      short: 'Right on the page it’s about. It takes ten seconds and needs no account.',
      body: [
        { kind: 'watch', icon: 'warning', title: 'Are you in danger?', text: 'Then call first: 110 for the police, 112 for an ambulance.' },
        {
          kind: 'steps',
          steps: [
            { title: 'Open the page', text: 'The event, the Place or the invitation.' },
            { title: 'Tap the three dots', text: 'They’re at the top. Choose *Something wrong?* there.' },
            { title: 'Choose the reason', text: 'Pick what fits best and send it.', see: { kind: 'button', label: 'Report' } },
          ],
        },
        {
          kind: 'look',
          title: 'What is it about?',
          rows: [
            ['A detail is wrong', 'The opening hours or the address, for example.', 'Choose the reason. We check it.'],
            ['Something is illegal', 'Content that has no place on mitda.', 'Choose *Inappropriate or illegal*. Leave your address and we email you our decision.'],
            ['It’s about a person', 'Someone from a round behaved badly.', 'Report the person in the round’s menu. They don’t learn who it came from.'],
          ],
        },
      ],
    },
  },
];
