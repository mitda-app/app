import type { HelpArticle } from '../types.ts';

export const plan: readonly HelpArticle[] = [
  {
    slug: 'start-a-vote',
    topic: 'plan',
    words: 'abstimmung umfrage whatsapp gruppe link teilen poll share group plan erstellen',
    to: '/',
    next: ['settle-a-plan', 'last-ride-home'],
    de: {
      title: 'Wie starte ich eine Abstimmung?',
      short: 'Such bis zu 5 Sachen aus, schick deinen Leuten den Link, fertig. Sie stimmen im Browser ab.',
      needs: [['person', 'Geht ohne Konto'], ['phone', 'Deine Leute brauchen keine App']],
      body: [
        {
          kind: 'time',
          title: 'Vom „Was machen wir?“ zum Plan.',
          parts: [
            ['1 bis 5', 'Vorschläge von dir', 'Events oder Places, gemischt wie du willst.'],
            ['Ein Link', 'für die ganze Gruppe', 'Alle tippen an, was ihnen passt.'],
            ['Steht', 'Der Plan ist fest', 'Die meisten Stimmen gewinnen.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Vorschläge sammeln', text: 'Tipp bei allem, was dir gefällt, auf das *Plus*. 1 bis 5 Events oder Places passen in einen Plan.', see: { kind: 'button', label: 'Zum Plan', icon: 'addToPlan' } },
            { title: 'Link in die Gruppe', text: 'Tipp in deinem Plan auf den Knopf und dann auf *Link zur Abstimmung teilen*.', see: { kind: 'button', label: 'Wer ist mitda?', to: '/plans' } },
            { title: 'Zusehen, wer dabei ist', text: 'Alle tippen an, was ihnen passt. Mehreres ist erlaubt, und du siehst jede Stimme mit Namen.' },
            { title: 'Festmachen', text: 'Reicht’s dir? Tipp in *Pläne* auf *Festmachen*. Steht es zwischen zweien gleich, entscheidet eine Münze.' },
          ],
        },
        {
          kind: 'table',
          title: 'Ein Vorschlag oder mehrere?',
          heads: ['1 Vorschlag', '2 bis 5'],
          rows: [
            ['Deine Leute antworten mit', 'Ja oder Nein', 'allem, was passt'],
            ['Gut, wenn', 'du schon weißt, wohin', 'ihr euch nie einig werdet'],
          ],
        },
        { kind: 'watch', icon: 'edit', title: 'Erst fertig sammeln, dann teilen.', text: 'Nach dem Teilen kannst du keine Vorschläge mehr tauschen. Dann hilft nur löschen und neu anfangen.' },
        {
          kind: 'notes',
          notes: [
            ['Niemand tippt auf Links?', 'Nimm *Als Bild & Text teilen*. Dann steht alles direkt im Chat.'],
            ['Wie lange läuft das?', 'Bis du festmachst oder der Abend vorbei ist. Eine Frist gibt es nicht.'],
          ],
        },
      ],
      cta: { title: 'Freitag schon was vor?', line: 'Schau, was los ist, und frag deine Leute.', label: 'Vorschläge sammeln' },
    },
    en: {
      title: 'How do I start a vote?',
      short: 'Pick up to 5 things, send your people the link, done. They vote in the browser.',
      needs: [['person', 'Works without an account'], ['phone', 'Your people don’t need the app']],
      body: [
        {
          kind: 'time',
          title: 'From “What are we doing?” to a plan.',
          parts: [
            ['1 to 5', 'suggestions from you', 'Events or Places, mixed as you like.'],
            ['One link', 'for the whole group', 'Everyone taps what suits them.'],
            ['Settled', 'The plan is on', 'Most votes win.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Collect suggestions', text: 'Tap the *plus* on everything you like. 1 to 5 events or Places fit into a plan.', see: { kind: 'button', label: 'Add to plan', icon: 'addToPlan' } },
            { title: 'Send the link', text: 'Tap the button in your plan, then *Share the vote link*.', see: { kind: 'button', label: 'Who’s in?', to: '/plans' } },
            { title: 'Watch who’s in', text: 'Everyone taps what suits them. More than one is fine, and you see every vote with a name.' },
            { title: 'Make it final', text: 'Seen enough? Tap *Make it final* in *Plans*. If two are tied, a coin decides.' },
          ],
        },
        {
          kind: 'table',
          title: 'One suggestion or several?',
          heads: ['1 suggestion', '2 to 5'],
          rows: [
            ['Your people answer with', 'yes or no', 'everything that suits them'],
            ['Good when', 'you know where to go', 'you never agree on anything'],
          ],
        },
        { kind: 'watch', icon: 'edit', title: 'Collect first, then share.', text: 'After sharing you can’t swap suggestions any more. The only way is to delete the plan and start over.' },
        {
          kind: 'notes',
          notes: [
            ['Nobody taps links?', 'Use *Share as image & text*. Then it’s all right there in the chat.'],
            ['How long does it run?', 'Until you make it final or the evening is over. There’s no deadline.'],
          ],
        },
      ],
      cta: { title: 'Any plans for Friday?', line: 'See what’s on and ask your people.', label: 'Collect suggestions' },
    },
  },
  {
    slug: 'vote-by-link',
    topic: 'plan',
    words: 'abstimmen antwort ändern browser ohne app change answer without app name',
    to: '/',
    next: ['vote-into-the-app', 'start-a-vote'],
    de: {
      title: 'Wie stimme ich ab, und kann ich es mir anders überlegen?',
      short: 'Link öffnen, alles antippen, was dir passt, Namen eintragen, fertig. Ändern geht, bis der Plan feststeht.',
      needs: [['person', 'Geht ohne Konto'], ['phone', 'Geht ohne App']],
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Link öffnen', text: 'Tipp ihn im Chat an. Ohne App öffnet er sich im Browser.' },
            { title: 'Antippen, was passt', text: 'Mehreres ist erlaubt. Je mehr du antippst, desto leichter findet ihr was.' },
            { title: 'Namen dazuschreiben', text: 'So wissen deine Leute, wer dabei ist. Dann nur noch bestätigen.', see: { kind: 'button', label: 'Fertig' } },
          ],
        },
        {
          kind: 'look',
          title: 'Anders überlegt?',
          rows: [
            ['Du willst was anderes', 'Deine Stimme lässt sich ändern, bis der Plan feststeht.', 'Öffne den Link noch mal im selben Browser und tipp um.'],
            ['Dir passt gar nichts', 'Auch das ist eine Antwort. Dann wartet niemand auf dich.', 'Tipp auf *Ich kann diesmal nicht*.'],
          ],
        },
        { kind: 'notes', notes: [['Wer sieht meine Stimme?', 'Alle, die den Link haben. Dort steht, wer wofür gestimmt hat.'], ['Muss ich mich anmelden?', 'Nein. Ein Name reicht.']] },
      ],
      cta: { title: 'Beim nächsten Mal fragst du.', line: 'Bis zu 5 Vorschläge, ein Link, und alle stimmen ab.', label: 'Vorschläge sammeln' },
    },
    en: {
      title: 'How do I vote, and can I change my mind?',
      short: 'Open the link, tap everything that suits you, enter your name, done. You can change it until the plan is settled.',
      needs: [['person', 'Works without an account'], ['phone', 'Works without the app']],
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Open the link', text: 'Tap it in the chat. Without the app it opens in the browser.' },
            { title: 'Tap what suits you', text: 'More than one is fine. The more you tap, the easier it is to agree.' },
            { title: 'Add your name', text: 'So your people know who’s in. Then just confirm.', see: { kind: 'button', label: 'Done' } },
          ],
        },
        {
          kind: 'look',
          title: 'Changed your mind?',
          rows: [
            ['You want something else', 'You can change your vote until the plan is settled.', 'Open the link again in the same browser and tap again.'],
            ['Nothing suits you', 'That’s an answer too. Then nobody waits for you.', 'Tap *I can’t make it this time*.'],
          ],
        },
        { kind: 'notes', notes: [['Who sees my vote?', 'Everyone with the link. It shows who voted for what.'], ['Do I have to sign in?', 'No. A name is enough.']] },
      ],
      cta: { title: 'Next time, you ask.', line: 'Up to 5 suggestions, one link, and everyone votes.', label: 'Collect suggestions' },
    },
  },
  {
    slug: 'settle-a-plan',
    topic: 'plan',
    words: 'festlegen festmachen entscheiden gleichstand unentschieden löschen ändern münze tie decide delete change options',
    to: '/plans',
    next: ['start-a-vote', 'last-ride-home'],
    de: {
      title: 'Wie steht der Plan am Ende fest?',
      short: 'Wer den Plan gemacht hat, tippt auf „Festmachen“. Die meisten Stimmen gewinnen.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Plan öffnen', text: 'Du findest ihn in *Pläne*.' },
            { title: 'Festmachen', text: 'Das geht, sobald mindestens eine Person Ja gesagt hat. Danach ist die Abstimmung zu.', see: { kind: 'button', label: 'Festmachen', to: '/plans' } },
          ],
        },
        {
          kind: 'look',
          title: 'Und wenn …?',
          rows: [
            ['Gleichstand', 'Zwei Vorschläge haben gleich viele Stimmen.', 'Tipp auf *Münze werfen*. Sie entscheidet.'],
            ['Ein Vorschlag passt nicht mehr', 'Nach dem Teilen lassen sich Vorschläge nicht tauschen.', 'Nimm *Plan löschen* und fang neu an. Der alte Link geht dann nicht mehr.'],
            ['Niemand macht fest', 'Eine Frist gibt es nicht. Ist der Abend vorbei, endet die Abstimmung von selbst.', 'Frag die Person, die den Plan gemacht hat. Nur sie kann festmachen.'],
          ],
        },
        { kind: 'watch', icon: 'checked', title: 'Fest heißt fest.', text: 'Ein festgemachter Plan lässt sich nicht wieder öffnen. Warte lieber, bis die Wichtigsten abgestimmt haben.' },
      ],
      cta: { title: 'Alle abgestimmt?', line: 'Dann mach den Abend fest.', label: 'Zu deinen Plänen' },
    },
    en: {
      title: 'How does the plan get settled?',
      short: 'Whoever made the plan taps “Make it final”. Most votes win.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Open the plan', text: 'You’ll find it in *Plans*.' },
            { title: 'Make it final', text: 'That works once at least one person said yes. Then the vote is closed.', see: { kind: 'button', label: 'Make it final', to: '/plans' } },
          ],
        },
        {
          kind: 'look',
          title: 'And if …?',
          rows: [
            ['It’s a tie', 'Two suggestions have the same number of votes.', 'Tap *Toss the coin*. It decides.'],
            ['A suggestion no longer fits', 'Suggestions can’t be swapped after sharing.', 'Use *Delete plan* and start over. The old link stops working then.'],
            ['Nobody settles it', 'There’s no deadline. Once the evening is over, the vote ends by itself.', 'Ask the person who made the plan. Only they can make it final.'],
          ],
        },
        { kind: 'watch', icon: 'checked', title: 'Final means final.', text: 'A final plan can’t be reopened. Better wait until the people who matter have voted.' },
      ],
      cta: { title: 'Has everyone voted?', line: 'Then make the evening final.', label: 'To your plans' },
    },
  },
  {
    slug: 'vote-into-the-app',
    topic: 'plan',
    words: 'link einfügen abstimmung in app holen paste plan fehlt missing',
    to: '/plans',
    next: ['settle-a-plan', 'no-account'],
    de: {
      title: 'Ich habe im Browser abgestimmt. Wie kommt der Plan in die App?',
      short: 'Tipp den Link im Chat noch mal an, wenn die App installiert ist. Dann öffnet er sich dort und steht in „Pläne“.',
      body: [
        {
          kind: 'look',
          title: 'Drei Wege, einer reicht.',
          rows: [
            ['Du hast den Chat noch', 'Mit installierter App öffnet sich der Link dort statt im Browser.', 'Tipp ihn einfach noch mal an.'],
            ['Der Link öffnet den Browser', 'Dann holst du ihn dir von Hand.', 'Kopier ihn. Solange *Pläne* leer ist, steht dort ganz unten *Link einfügen*.'],
            ['Du hast ein Konto', 'Deine Pläne hängen am Konto, nicht am Gerät.', 'Meld dich im Browser und in der App mit demselben Konto an.'],
          ],
        },
      ],
      cta: { title: 'Alles an einem Ort.', line: 'In „Pläne“ stehen deine Abstimmungen und was schon fest ist.', label: 'Zu deinen Plänen' },
    },
    en: {
      title: 'I voted in the browser. How do I get the plan into the app?',
      short: 'Tap the link in the chat again once the app is installed. It opens there and shows up in “Plans”.',
      body: [
        {
          kind: 'look',
          title: 'Three ways, one is enough.',
          rows: [
            ['You still have the chat', 'With the app installed, the link opens there instead of in the browser.', 'Just tap it again.'],
            ['The link opens the browser', 'Then you bring it over by hand.', 'Copy it. While *Plans* is empty, *Paste a link* is at the very bottom.'],
            ['You have an account', 'Your plans belong to the account, not the device.', 'Sign in with the same account in the browser and the app.'],
          ],
        },
      ],
      cta: { title: 'All in one place.', line: '“Plans” has your votes and what’s already settled.', label: 'To your plans' },
    },
  },
  {
    slug: 'invite-people',
    topic: 'plan',
    words: 'einladung party geburtstag zuhause adresse birthday invitation home absagen',
    to: '/gather',
    next: ['crew', 'start-a-vote'],
    de: {
      title: 'Wie lade ich zu etwas Eigenem ein?',
      short: 'Geburtstag, Kochabend, Fußball im Park: Du legst es an und schickst einen Link. Antworten geht ohne Konto.',
      needs: [['person', 'Konto'], ['calendar', 'Für die nächsten 7 Tage']],
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Anlegen', text: 'Öffne *Pläne* und tipp auf das Plus oder auf den Knopf.', see: { kind: 'button', label: 'Selbst was starten', to: '/gather' } },
            { title: 'Was, wann, wo', text: 'Sag, was du vorhast und wann es losgeht. Beim Ort wählst du *In einem Place*, *Draußen* oder *Bei mir*.' },
            { title: 'Link verschicken', text: 'Tipp auf *Leute einladen* und dann auf *Link teilen*. Deine Gäste antworten im Browser.' },
          ],
        },
        {
          kind: 'table',
          title: 'Bei dir zuhause: Wer sieht was?',
          heads: ['Mit Link', 'Nach der Zusage'],
          best: 1,
          rows: [
            ['Was und wann', '+', '+'],
            ['Deine Adresse', '-', '+'],
            ['Namen der Gäste', '-', '+'],
          ],
        },
        { kind: 'watch', icon: 'home', title: 'Schick den Link nur an Leute, die kommen dürfen.', text: 'Wer ihn hat, kann zusagen. Und wer zusagt, sieht deine Adresse.' },
        { kind: 'notes', notes: [['Es klappt doch nicht?', '*Absagen* gilt endgültig. Wer angemeldet zugesagt hat, bekommt Bescheid.'], ['Brauchen meine Gäste ein Konto?', 'Nein. Nur du brauchst eins, um die Einladung anzulegen.']] },
      ],
      cta: { title: 'Wozu lädst du ein?', line: 'Drei Angaben, ein Link, fertig.', label: 'Einladung anlegen' },
    },
    en: {
      title: 'How do I invite people to something of my own?',
      short: 'A birthday, a cooking night, football in the park: you set it up and send a link. Answering needs no account.',
      needs: [['person', 'Account'], ['calendar', 'For the next 7 days']],
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Set it up', text: 'Open *Plans* and tap the plus or the button.', see: { kind: 'button', label: 'Start something yourself', to: '/gather' } },
            { title: 'What, when, where', text: 'Say what you’re up to and when it starts. For the location choose *At a Place*, *Outside* or *At mine*.' },
            { title: 'Send the link', text: 'Tap *Invite people*, then *Share link*. Your guests answer in the browser.' },
          ],
        },
        {
          kind: 'table',
          title: 'At your home: who sees what?',
          heads: ['With the link', 'After a yes'],
          best: 1,
          rows: [
            ['What and when', '+', '+'],
            ['Your address', '-', '+'],
            ['Names of the guests', '-', '+'],
          ],
        },
        { kind: 'watch', icon: 'home', title: 'Only send the link to people who may come.', text: 'Whoever has it can say yes. And whoever says yes sees your address.' },
        { kind: 'notes', notes: [['It’s not happening after all?', '*Call it off* is final. Signed-in guests who said yes are told.'], ['Do my guests need an account?', 'No. Only you need one to set up the invitation.']] },
      ],
      cta: { title: 'What are you inviting to?', line: 'Three details, one link, done.', label: 'Set up an invitation' },
    },
  },
];
