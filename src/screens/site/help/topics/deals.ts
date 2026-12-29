import type { HelpArticle } from '../types.ts';

export const deals: readonly HelpArticle[] = [
  {
    slug: 'redeem-a-deal',
    topic: 'deals',
    words: 'gutschein rabatt aufs haus einlösen sichern aktivieren voucher discount claim runde',
    to: '/',
    next: ['deal-not-working', 'start-a-vote'],
    de: {
      title: 'Wie löse ich einen Gruppen-Deal ein?',
      short: 'Erst sichern, dann vor dem Personal aktivieren. Eine Person macht das für die ganze Gruppe.',
      needs: [['person', 'Konto'], ['where', 'Genauer Standort'], ['everywhere', 'Internet']],
      body: [
        {
          kind: 'time',
          title: 'Zwei Uhren, nacheinander.',
          span: [15, 10, 7],
          parts: [
            ['15 Min.', 'Gesichert', 'Der Deal ist für euch reserviert. Ihr könnt ihn noch zurückgeben.'],
            ['10 Min.', 'Aktiviert', 'Jetzt zeigt ihr ihn vor. Zurück geht nicht mehr.'],
            ['Fertig', 'Eingelöst', 'Viel Spaß euch.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Deal sichern', text: 'Öffne das Event oder den Place und tipp auf den Knopf. Das geht zu den Deal-Zeiten, auch schon von unterwegs.', see: { kind: 'button', label: 'Deal sichern', icon: 'deal' } },
            { title: 'Gruppe angeben', text: 'Sag, wie viele ihr seid, und bestätige. Dann laufen die 15 Minuten. Zeit genug, um alle an die Bar zu holen.' },
            { title: 'Zusammen zum Personal', text: 'Erst wenn jemand vom Personal vor euch steht, hältst du den Knopf gedrückt, bis er voll ist. Im Browser tippst du auf *Vor dem Personal aktivieren*.', see: { kind: 'hold', label: 'Gedrückt halten zum Aktivieren' } },
            { title: 'Handy zeigen', text: 'Farbe und Tier wechseln jeden Tag. Das Personal vergleicht sie mit seinem Zeichen von heute, und ihr bekommt euren Deal.', see: { kind: 'sign', word: 'Otter', name: 'Mint' } },
          ],
        },
        { kind: 'watch', icon: 'approachable', title: 'Nicht zu früh aktivieren.', text: 'Nach 10 Minuten ist der Deal eingelöst, auch wenn ihn niemand gesehen hat. Dann ist meistens erst mal Pause, üblich sind 14 Tage.' },
        {
          kind: 'notes',
          notes: [
            ['Doch nicht?', 'Gib ihn vor dem Aktivieren mit *Freigeben* zurück. Dann kann ihn eine andere Gruppe haben.'],
            ['Die 15 Minuten sind um?', 'Nichts passiert. Sicher ihn einfach neu, solange noch einer da ist.'],
            ['Warum der Standort?', 'Aktivieren geht nur im Place. mitda prüft das einmal und speichert deinen Standort nicht.'],
            ['Müssen alle die App haben?', 'Nein. Ein Handy reicht für die ganze Gruppe.'],
          ],
        },
      ],
      cta: { title: 'Und wo gibt’s was aufs Haus?', line: 'Schau, was heute für deine Runde drin ist.', label: 'Deals entdecken' },
    },
    en: {
      title: 'How do I redeem a group deal?',
      short: 'Claim it first, then activate it in front of the staff. One person does it for the whole group.',
      needs: [['person', 'Account'], ['where', 'Precise location'], ['everywhere', 'Internet']],
      body: [
        {
          kind: 'time',
          title: 'Two clocks, one after the other.',
          span: [15, 10, 7],
          parts: [
            ['15 min', 'Claimed', 'The deal is held for you. You can still give it back.'],
            ['10 min', 'Activated', 'Now you show it. There’s no way back.'],
            ['Done', 'Redeemed', 'Have fun.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Claim the deal', text: 'Open the event or Place and tap the button. That works during the deal’s hours, even while you’re on your way.', see: { kind: 'button', label: 'Claim deal', icon: 'deal' } },
            { title: 'Say how many you are', text: 'Set your group and confirm. Then the 15 minutes start. Enough time to get everyone to the bar.' },
            { title: 'Go to the staff together', text: 'Only when a member of staff is in front of you, hold the button until it’s full. In the browser, tap *Activate in front of the staff*.', see: { kind: 'hold', label: 'Hold to activate' } },
            { title: 'Show your phone', text: 'Colour and animal change every day. The staff compare them with today’s sign, and you get your deal.', see: { kind: 'sign', word: 'Otter', name: 'Mint' } },
          ],
        },
        { kind: 'watch', icon: 'approachable', title: 'Don’t activate too early.', text: 'After 10 minutes the deal is redeemed, even if nobody saw it. Then there’s usually a break, 14 days is common.' },
        {
          kind: 'notes',
          notes: [
            ['Changed your mind?', 'Before activating, *Give it back* returns it. Then another group can have it.'],
            ['The 15 minutes are over?', 'No harm done. Just claim it again while there’s one left.'],
            ['Why the location?', 'You can only activate at the Place. mitda checks once and doesn’t store your location.'],
            ['Does everyone need the app?', 'No. One phone is enough for the whole group.'],
          ],
        },
      ],
      cta: { title: 'So where’s something on the house?', line: 'See what’s in it for your group today.', label: 'Discover deals' },
    },
  },
  {
    slug: 'deal-not-working',
    topic: 'deals',
    words: 'geht nicht ausgegraut schon eingelöst alle weg standort fehler location error redeemed gone',
    to: '/',
    next: ['redeem-a-deal', 'deals-and-age'],
    de: {
      title: 'Warum kann ich den Deal nicht sichern oder aktivieren?',
      short: 'Such den Satz, der bei dir steht. Daneben steht, was er heißt und was du tun kannst.',
      body: [
        {
          kind: 'look',
          title: 'Beim Sichern.',
          rows: [
            ['Deal verfügbar in …', 'Der Deal gilt nur an bestimmten Abenden oder Uhrzeiten.', 'Warte, bis die Zeit um ist. Dann kannst du ihn sichern.'],
            ['Ab 4 geht’s los', 'Ihr seid weniger, als der Deal verlangt.', 'Holt noch wen dazu.'],
            ['Schon eingelöst / Wieder ab …', 'Du hattest ihn schon. Danach ist Pause, üblich sind 14 Tage. Der Place kann das ändern.', 'Merk dir das Datum, wenn eins dabeisteht. Deals in anderen Places gehen trotzdem.'],
            ['Gerade alle weg', 'Alle Deals sind vergeben oder gerade reserviert.', 'Schau in 15 Minuten noch mal. Lässt eine Gruppe ihren verfallen, wird er wieder frei.'],
          ],
        },
        {
          kind: 'look',
          title: 'Beim Aktivieren.',
          rows: [
            ['Noch nicht da', 'Du bist zu weit vom Place weg.', 'Geh hin. Sobald du da bist, steht dort *Du bist da*.'],
            ['Standort ist aus', 'mitda darf deinen Standort nicht sehen.', 'Erlaub ihn in den Handy-Einstellungen. Wir prüfen ihn einmal und speichern ihn nicht.'],
            ['Nur ungefährer Standort', 'Dein Handy verrät mitda nur die Gegend. Das reicht nicht.', 'Schalt in den Handy-Einstellungen bei mitda den genauen Standort ein.'],
            ['Dein Handy findet dich nicht', 'In Kellern und hinter dicken Wänden kommt das vor.', 'Geh kurz zur Tür oder ans Fenster und halt noch mal gedrückt.'],
            ['Die 15 Minuten sind um', 'Eure Reservierung ist abgelaufen. Eingelöst ist noch nichts.', 'Sicher ihn neu.'],
          ],
        },
      ],
      cta: { title: 'Der hier klappt nicht?', line: 'Vielleicht läuft woanders einer, der gerade gilt.', label: 'Andere Deals entdecken' },
    },
    en: {
      title: 'Why can’t I claim or activate the deal?',
      short: 'Find the line you see on your phone. Next to it is what it means and what you can do.',
      body: [
        {
          kind: 'look',
          title: 'When claiming.',
          rows: [
            ['Deal available in …', 'The deal is only valid on certain nights or hours.', 'Wait until the time is up. Then you can claim it.'],
            ['Starts at 4', 'You’re fewer than the deal needs.', 'Bring someone along.'],
            ['Already redeemed / Again from …', 'You’ve had it before. Then there’s a break, 14 days is common. The Place can change that.', 'Remember the date if there is one. Deals at other Places still work.'],
            ['All gone for now', 'All deals are taken or held right now.', 'Check again in 15 minutes. If a group lets theirs lapse, it becomes free again.'],
          ],
        },
        {
          kind: 'look',
          title: 'When activating.',
          rows: [
            ['Not there yet', 'You’re too far from the Place.', 'Go there. As soon as you arrive it says *You’re there*.'],
            ['Location is off', 'mitda isn’t allowed to see your location.', 'Allow it in your phone’s settings. We check it once and don’t store it.'],
            ['Only approximate location', 'Your phone only tells mitda the area. That’s not enough.', 'Turn on precise location for mitda in your phone’s settings.'],
            ['Your phone can’t find you', 'That happens in basements and behind thick walls.', 'Step to the door or a window and hold again.'],
            ['The 15 minutes are up', 'Your hold has run out. Nothing has been redeemed yet.', 'Claim it again.'],
          ],
        },
      ],
      cta: { title: 'This one won’t work?', line: 'Maybe there’s one somewhere else that’s valid right now.', label: 'Discover other deals' },
    },
  },
  {
    slug: 'deals-and-age',
    topic: 'deals',
    words: 'alkohol alter jugendschutz unter 18 geburtsdatum falsch age alcohol birthday wrong ausweis id',
    to: '/age',
    next: ['redeem-a-deal', 'open-rounds'],
    de: {
      title: 'Warum fragt mitda nach meinem Alter?',
      short: 'Weil manche Deals Alkohol enthalten. mitda fragt erst, wenn du so einen Deal ansiehst, und nur nach Monat und Jahr.',
      body: [
        {
          kind: 'look',
          title: 'Was dein Alter ändert.',
          rows: [
            ['Du bist alt genug', 'Du siehst den ganzen Deal. Ab wann er gilt, steht schon auf der Karte.', 'Nimm trotzdem den Ausweis mit. Das Personal kann ihn sehen wollen.'],
            ['Du bist noch zu jung', 'Du siehst die alkoholfreie Variante, wenn der Place eine anbietet.', 'Such dir sonst einen Deal ohne Alkohol.'],
            ['Du willst in eine offene Runde', 'Unter 18 und ab 18 bleiben dort unter sich.', 'Gib dein Alter an, dann siehst du, welche für dich gehen.'],
          ],
        },
        { kind: 'watch', icon: 'idCard', title: 'Gib gleich das richtige Alter an.', text: 'Mit einem Konto kannst du danach nicht mehr zwischen unter 18 und ab 18 wechseln. Vertippt? Schreib uns.' },
        { kind: 'notes', notes: [['Wer sieht mein Alter?', 'Kein anderer Gast. Das sieht außer dir niemand.'], ['Wo finde ich es wieder?', 'Unter *Konto*, *Für dich*, *Alter*.']] },
      ],
      cta: { title: 'Was geht für dich?', line: 'Monat und Jahr reichen.', label: 'Alter angeben' },
    },
    en: {
      title: 'Why does mitda ask for my age?',
      short: 'Because some deals include alcohol. mitda only asks when you look at one, and only for month and year.',
      body: [
        {
          kind: 'look',
          title: 'What your age changes.',
          rows: [
            ['You’re old enough', 'You see the whole deal. The card already says from what age it is.', 'Bring your ID anyway. The staff may ask for it.'],
            ['You’re still too young', 'You see the alcohol-free version when the Place offers one.', 'Otherwise pick a deal without alcohol.'],
            ['You want to join an open round', 'Under 18 and 18+ stay among themselves there.', 'Enter your age and you see which ones work for you.'],
          ],
        },
        { kind: 'watch', icon: 'idCard', title: 'Enter the right age the first time.', text: 'With an account you can’t switch between under 18 and 18+ afterwards. Mistyped? Write to us.' },
        { kind: 'notes', notes: [['Who sees my age?', 'No other guest. Nobody but you sees it.'], ['Where do I find it again?', 'Under *Account*, *For you*, *Age*.']] },
      ],
      cta: { title: 'What works for you?', line: 'Month and year are enough.', label: 'Enter your age' },
    },
  },
];
