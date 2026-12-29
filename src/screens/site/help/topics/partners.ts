// Places are "Sie" until they have an account and "du" in Mein Place (docs/design/BRAND.md "Address").
import type { HelpArticle } from '../types.ts';

export const partners: readonly HelpArticle[] = [
  {
    slug: 'list-your-place',
    topic: 'partners',
    words: 'eintragen registrieren bar café club claim register venue übernehmen inhaber zugang',
    to: '/for-places/start',
    early: true,
    read: '/for-organizers',
    next: ['partner-costs', 'create-a-deal'],
    de: {
      title: 'Wie kommt mein Place zu mitda?',
      short: 'Suchen Sie ihn auf mitda.de. Viele Places stehen schon da, dann übernehmen Sie nur den Eintrag.',
      needs: [['costs', 'Zurzeit kostenlos'], ['mail', 'Eine E-Mail-Adresse']],
      body: [
        {
          kind: 'time',
          title: 'Von der Suche zum Zugang.',
          parts: [
            ['Heute', 'Sie fordern Zugang an', 'Name suchen, ein paar kurze Fragen, fertig.'],
            ['2 Werktage', 'Wir prüfen', 'So lange dauert es meistens. Wir schauen, dass der Place zu Ihnen gehört.'],
            ['Los', 'Ihr Link kommt per Mail', 'Damit legen Sie Ihr Konto an.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Place suchen', text: 'Tippen Sie den Namen ein und wählen Sie ihn aus. Fehlt er, tragen Sie ihn neu ein.' },
            { title: 'Fragen beantworten', text: 'Es sind nur ein paar. Danach schicken Sie die Anfrage ab.', see: { kind: 'button', label: 'Zugang anfordern', to: '/for-places/start' } },
            { title: 'Link öffnen', text: 'Er kommt per Mail und gilt 14 Tage. Danach pflegen Sie Ihren Place selbst.' },
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Dort steht „Wird schon gepflegt“?', 'Dann kümmert sich bereits jemand um den Eintrag. Schreiben Sie uns, wir klären das.'],
            ['Sie veranstalten ohne eigenen Place?', 'Dann fordern Sie Ihren Zugang unter „Für Veranstalter“ an.'],
          ],
        },
      ],
      cta: { title: 'Steht Ihr Place schon da?', line: 'Name eintippen, dann sehen Sie es sofort.', label: 'Place eintragen' },
    },
    en: {
      title: 'How do I get my Place on mitda?',
      short: 'Search for it on mitda.de. Many Places are already there, then you just take over the listing.',
      needs: [['costs', 'Free right now'], ['mail', 'An email address']],
      body: [
        {
          kind: 'time',
          title: 'From search to access.',
          parts: [
            ['Today', 'You request access', 'Search the name, a few short questions, done.'],
            ['2 working days', 'We check', 'That’s how long it usually takes. We make sure the Place belongs to you.'],
            ['Go', 'Your link comes by email', 'You create your account with it.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Search for your Place', text: 'Type in the name and pick it. If it’s missing, add it as new.' },
            { title: 'Answer the questions', text: 'There are only a few. Then you send the request.', see: { kind: 'button', label: 'Request access', to: '/for-places/start' } },
            { title: 'Open the link', text: 'It comes by email and is valid for 14 days. After that you look after your Place yourself.' },
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['It says “Already looked after”?', 'Then someone is taking care of the listing. Write to us and we’ll sort it out.'],
            ['You put on events without a Place of your own?', 'Request your access under “For organizers”.'],
          ],
        },
      ],
      cta: { title: 'Is your Place already there?', line: 'Type the name and you’ll see right away.', label: 'Add your Place' },
    },
  },
  {
    slug: 'partner-costs',
    topic: 'partners',
    words: 'preis gebühr provision kosten abo fee price commission gründungspartner founding',
    to: '/for-places/start',
    early: true,
    read: '/legal/partners',
    next: ['list-your-place', 'create-a-deal'],
    de: {
      title: 'Was kostet mitda für Places und Veranstalter?',
      short: 'Zurzeit nichts. Später zahlen Places einen festen Betrag pro Gruppe, die wirklich da war, mit einem Deckel im Monat.',
      body: [
        { kind: 'cap', title: 'Viele Gruppen, trotzdem ein Deckel.', label: 'Ihre Kosten im Monat, später', cap: 'Deckel', none: 'keine Gruppe', many: 'viele Gruppen', foot: 'Ohne Zahlen, denn der Preis steht noch nicht fest.' },
        {
          kind: 'table',
          title: 'Was bleibt kostenlos?',
          heads: ['Heute', 'Später'],
          best: 0,
          rows: [
            ['Eintrag, Events und Öffnungszeiten', '0 €', '0 €'],
            ['Follower und Ihre Zahlen', '0 €', '0 €'],
            ['mitda für Veranstalter', '0 €', '0 €'],
            ['Gruppen-Deals', '0 €', 'fester Betrag pro Gruppe, mit Deckel'],
          ],
        },
        { kind: 'watch', icon: 'shield', title: 'Ohne Ihr Ja kostet nichts etwas.', text: 'Den Preis nennen wir zwei Monate vorher schriftlich. Sagen Sie nicht Ja, pausieren nur Ihre Deals. Der Eintrag bleibt.' },
        {
          kind: 'notes',
          notes: [
            ['Wofür genau zahle ich später?', 'Für eine Gruppe, die ihren Deal bei Ihnen vor Ort aktiviert hat. Nicht für Aufrufe und nicht für Klicks.'],
            ['Und wenn eine Gruppe nicht stimmt?', 'Tippen Sie sie in „Mein Place“ an, bis zu 7 Tage danach. Sie zählt dann nicht mehr mit, und wir sehen es uns an.'],
            ['Was ist ein Gründungspartner?', 'Wer dabei ist, bevor wir den Preis ankündigen. Gründungspartner zahlen danach für eine feste Zeit weniger.'],
            ['Komme ich wieder raus?', 'Jederzeit, mit einer Nachricht. Eine Laufzeit gibt es nicht.'],
          ],
        },
      ],
      cta: { title: 'Jetzt dabei sein, später weniger zahlen.', line: 'Name des Places, ein paar kurze Fragen, fertig.', label: 'Gründungspartner werden' },
    },
    en: {
      title: 'What does mitda cost for Places and organizers?',
      short: 'Nothing right now. Later, Places pay a fixed amount per group that was really there, with a monthly cap.',
      body: [
        { kind: 'cap', title: 'Many groups, still a cap.', label: 'Your monthly cost, later', cap: 'Cap', none: 'no groups', many: 'many groups', foot: 'Without numbers, because the price isn’t set yet.' },
        {
          kind: 'table',
          title: 'What stays free?',
          heads: ['Today', 'Later'],
          best: 0,
          rows: [
            ['Listing, events and opening hours', '€0', '€0'],
            ['Followers and your numbers', '€0', '€0'],
            ['mitda for organizers', '€0', '€0'],
            ['Group deals', '€0', 'fixed amount per group, with a cap'],
          ],
        },
        { kind: 'watch', icon: 'shield', title: 'Nothing costs anything without your yes.', text: 'We tell you the price in writing two months ahead. If you don’t say yes, only your deals pause. The listing stays.' },
        {
          kind: 'notes',
          notes: [
            ['What exactly do I pay for later?', 'For a group that activated its deal on site at your Place. Not for views and not for clicks.'],
            ['And if something’s wrong with a group?', 'Tap it in “My Place”, up to 7 days later. It stops counting and we take a look.'],
            ['What is a founding partner?', 'Whoever joins before we announce the price. Founding partners then pay less for a fixed time.'],
            ['Can I get out again?', 'Any time, with a message. There’s no minimum term.'],
          ],
        },
      ],
      cta: { title: 'Join now, pay less later.', line: 'The Place’s name, a few short questions, done.', label: 'Become a founding partner' },
    },
  },
  {
    slug: 'create-a-deal',
    topic: 'partners',
    words: 'gruppen-deal anlegen pausieren stoppen ändern aufs haus pause create offer angebot limit',
    to: '/manage',
    early: true,
    next: ['check-a-deal', 'partner-costs'],
    de: {
      title: 'Wie lege ich einen Deal an, und wie pausiere ich ihn?',
      short: 'In „Mein Place“ mit einem Satz zum Antippen. Pausieren geht jederzeit mit einem Schalter.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Anfangen', text: 'Du findest den Knopf in *Heute*.', see: { kind: 'button', label: 'Deal anbieten', icon: 'deal', to: '/manage' } },
            { title: 'Den Satz fertig tippen', text: 'Dein Deal steht da als ein Satz. Tipp auf ein Wort und such dir was aus: ab wie vielen Leuten, was es gibt, an welchen Tagen und ab wann.' },
            { title: 'Starten', text: 'Lies ihn noch mal durch. Passt er, geht es los.', see: { kind: 'button', label: 'Deal starten' } },
          ],
        },
        {
          kind: 'look',
          title: 'Und danach?',
          rows: [
            ['Du brauchst eine Pause', 'Der Deal verschwindet für Gäste, bis du ihn wieder einschaltest.', 'Leg in *Programm* unter *Deals* den Schalter *Aktiv* um. Auf Wunsch nur bis morgen.'],
            ['Du willst mehr festlegen', 'Mehrere Stufen, eine Obergrenze oder ein letzter Tag.', 'Tipp auf *Mehr einstellen*.'],
            ['Der Deal soll ganz weg', 'Löschen geht, wenn er pausiert ist.', 'Erst pausieren, dann löschen.'],
          ],
        },
        { kind: 'notes', notes: [['Wann sehen ihn die Gäste?', 'Deine ersten 3 Einträge sehen wir kurz durch. Danach ist alles sofort online.'], ['Wie oft kann ein Gast ihn einlösen?', 'Einmal am Abend. Danach ist Pause, üblich sind 14 Tage.']] },
      ],
      cta: { title: 'Gib der Gruppe einen Grund.', line: 'Ein Satz, und dein Deal steht.', label: 'Mein Place öffnen' },
    },
    en: {
      title: 'How do I create a deal, and how do I pause it?',
      short: 'In “My Place”, with a sentence you tap together. You can pause any time with one switch.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Begin', text: 'You’ll find the button under *Today*.', see: { kind: 'button', label: 'Offer a deal', icon: 'deal', to: '/manage' } },
            { title: 'Tap the sentence together', text: 'Your deal is there as one sentence. Tap a word and pick something: from how many people, what they get, on which days and from when.' },
            { title: 'Start it', text: 'Read it once more. If it’s right, off you go.', see: { kind: 'button', label: 'Start the deal' } },
          ],
        },
        {
          kind: 'look',
          title: 'And then?',
          rows: [
            ['You need a break', 'Guests don’t see the deal until you switch it back on.', 'Flip the *Active* switch in *Programme* under *Deals*. Only until tomorrow if you like.'],
            ['You want to set more', 'Several tiers, a limit or a last day.', 'Tap *More settings*.'],
            ['The deal should go for good', 'You can delete it once it’s paused.', 'Pause first, then delete.'],
          ],
        },
        { kind: 'notes', notes: [['When do guests see it?', 'We take a quick look at your first 3 entries. After that everything is live at once.'], ['How often can a guest redeem it?', 'Once a night. Then there’s a break, 14 days is common.']] },
      ],
      cta: { title: 'Give the group a reason.', line: 'One sentence and your deal is set.', label: 'Open My Place' },
    },
  },
  {
    slug: 'check-a-deal',
    topic: 'partners',
    words: 'personal kasse prüfen zeichen tier otter betrug fake staff verify sign scanner tresen',
    to: '/manage',
    early: true,
    next: ['team', 'create-a-deal'],
    de: {
      title: 'Wie prüft das Personal einen Deal?',
      short: 'Hinschauen reicht. Das Zeichen auf dem Handy des Gastes muss dasselbe sein wie das von heute in „Mein Place“.',
      needs: [['eye', 'Nur hinschauen'], ['qr', 'Nichts scannen']],
      body: [
        {
          kind: 'steps',
          title: 'Drei Blicke.',
          steps: [
            { title: 'Farbe und Tier', text: 'Sind sie gleich wie dein Zeichen von heute unter *Bar*? Es wechselt jeden Tag um 6 Uhr morgens.', see: { kind: 'sign', word: 'Otter', name: 'Mint' } },
            { title: 'Der Kreis', text: 'Er muss ablaufen. Steht er still, ist es nur ein Bild.' },
            { title: 'Die Gruppe', text: 'Sind so viele Leute da, wie es dort steht? Dann raus damit.' },
          ],
        },
        { kind: 'watch', icon: 'idCard', title: 'Steht „Alkohol: Ausweis checken“ da?', text: 'Dann lass dir den Ausweis zeigen, bevor du etwas ausgibst.' },
        {
          kind: 'look',
          title: 'Etwas passt nicht?',
          rows: [
            ['Andere Farbe, anderes Tier', 'Der Deal ist nicht von heute.', 'Bitte den Gast, ihn in der App noch mal zu öffnen.'],
            ['Der Kreis ist zu', 'Die Runde gab es schon.', 'Sag freundlich Nein.'],
            ['Weniger Leute als angegeben', 'Dann gilt der Deal so nicht.', 'Du entscheidest. Tipp die Gruppe unter *Einlösungen* an, bis zu 7 Tage danach. Sie zählt dann nicht mit, und wir sehen es uns an.'],
            ['Du bist unsicher', 'Jede echte Einlösung steht auch bei dir.', 'Vergleich den Code unter *Heute eingelöst*. Er wechselt alle 30 Sekunden.'],
          ],
        },
        { kind: 'notes', notes: [['Wer im Team sieht das Zeichen?', 'Alle, auch wer nur die Rolle *Personal* hat.'], ['Können wir das üben?', 'Ja. Unter *Bar* gibt es „Echt oder nicht?“ mit drei Handys zum Ausprobieren.']] },
      ],
      cta: { title: 'Zeig’s deinem Team vor der Schicht.', line: 'Drei Handys, eine Minute.', label: 'Mein Place öffnen' },
    },
    en: {
      title: 'How do the staff check a deal?',
      short: 'A look is enough. The sign on the guest’s phone has to be the same as today’s in “My Place”.',
      needs: [['eye', 'Just look'], ['qr', 'Nothing to scan']],
      body: [
        {
          kind: 'steps',
          title: 'Three looks.',
          steps: [
            { title: 'Colour and animal', text: 'Are they the same as today’s sign under *Bar*? It changes every day at 6 in the morning.', see: { kind: 'sign', word: 'Otter', name: 'Mint' } },
            { title: 'The circle', text: 'It has to run down. If it stands still, it’s just a picture.' },
            { title: 'The group', text: 'Are there as many people as it says? Then hand it over.' },
          ],
        },
        { kind: 'watch', icon: 'idCard', title: 'Does it say “Alcohol: check ID”?', text: 'Then ask to see an ID before you hand anything over.' },
        {
          kind: 'look',
          title: 'Something’s off?',
          rows: [
            ['Another colour, another animal', 'The deal isn’t from today.', 'Ask the guest to open it again in the app.'],
            ['The circle is closed', 'They already had that round.', 'Say no in a friendly way.'],
            ['Fewer people than stated', 'Then the deal isn’t valid like this.', 'It’s your call. Tap the group under *Redemptions*, up to 7 days later. It stops counting and we take a look.'],
            ['You’re not sure', 'Every real redemption is on your side too.', 'Compare the code under *Redeemed today*. It changes every 30 seconds.'],
          ],
        },
        { kind: 'notes', notes: [['Who in the team sees the sign?', 'Everyone, even with only the *Staff* role.'], ['Can we practise this?', 'Yes. “Real or not?” under *Bar* has three phones to try it on.']] },
      ],
      cta: { title: 'Show your team before the shift.', line: 'Three phones, one minute.', label: 'Open My Place' },
    },
  },
  {
    slug: 'add-an-event',
    topic: 'partners',
    words: 'veranstaltung eintragen serie wöchentlich veröffentlichen planen series weekly schedule konzert',
    to: '/manage',
    early: true,
    next: ['cancel-an-event', 'create-a-deal'],
    de: {
      title: 'Wie trage ich ein Event ein?',
      short: 'In „Mein Place“ mit drei Fragen: was, wann und was es kostet.',
      body: [
        {
          kind: 'time',
          title: 'Drei Fragen, dann steht’s.',
          parts: [
            ['Was?', 'Quiz, Konzert, Party …', 'Tipp an, was am besten passt.'],
            ['Wann?', 'Tag und Beginn', 'Heute, morgen oder später.'],
            ['Wie viel?', 'Der Eintritt', 'Kostenlos, ein Preis oder „Weiß ich noch nicht“.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Anfangen', text: 'Du findest den Knopf in *Heute*.', see: { kind: 'button', label: 'Event eintragen', icon: 'calendar', to: '/manage' } },
            { title: 'Anschauen', text: 'Nach den drei Fragen siehst du das Event so, wie es deine Gäste sehen.' },
            { title: 'Eintragen', text: 'Ändern oder absagen kannst du es jederzeit.', see: { kind: 'button', label: 'Ja, eintragen' } },
          ],
        },
        {
          kind: 'look',
          title: 'Dein Event ist anders?',
          rows: [
            ['Es läuft jede Woche', 'Du trägst es einmal ein, die Termine entstehen von selbst.', 'Tipp bei der ersten Frage auf *Was anderes* und stell *Wiederholt sich* ein.'],
            ['Es ist woanders', 'Events gehen auch in einem fremden Place.', 'Tipp auf *Was anderes* und wähl *Anderer Place*.'],
            ['Es soll noch geheim bleiben', 'Du bereitest es vor, und es geht zur gewünschten Zeit raus.', 'Tipp auf *Was anderes* und nimm *Später veröffentlichen*.'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Wo kommt das Bild hin?', 'Bild, Line-up und Ticketlink ergänzt du danach am Event.'],
            ['Wer erfährt davon?', 'Wer dir folgt, bekommt eine Mitteilung. Alle anderen finden es in *Entdecken*.'],
            ['Wann ist es online?', 'Deine ersten 3 Einträge sehen wir kurz durch. Danach ist alles sofort da.'],
          ],
        },
      ],
      cta: { title: 'Was ist bei dir los?', line: 'Drei Fragen, und deine Gäste wissen es auch.', label: 'Mein Place öffnen' },
    },
    en: {
      title: 'How do I add an event?',
      short: 'In “My Place” with three questions: what, when and what it costs.',
      body: [
        {
          kind: 'time',
          title: 'Three questions and it’s set.',
          parts: [
            ['What?', 'Quiz, concert, party …', 'Tap whatever fits best.'],
            ['When?', 'Day and start', 'Today, tomorrow or later.'],
            ['How much?', 'The entry', 'Free, a price or “I don’t know yet”.'],
          ],
        },
        {
          kind: 'steps',
          steps: [
            { title: 'Begin', text: 'You’ll find the button under *Today*.', see: { kind: 'button', label: 'Add an event', icon: 'calendar', to: '/manage' } },
            { title: 'Take a look', text: 'After the three questions you see the event the way your guests will.' },
            { title: 'Add it', text: 'You can change or cancel it any time.', see: { kind: 'button', label: 'Yes, add it' } },
          ],
        },
        {
          kind: 'look',
          title: 'Is yours different?',
          rows: [
            ['It’s on every week', 'You add it once and the dates create themselves.', 'Tap *Something else* at the first question and set *Repeats*.'],
            ['It’s somewhere else', 'Events work at someone else’s Place too.', 'Tap *Something else* and choose *Another Place*.'],
            ['It should stay secret for now', 'You prepare it and it goes out at the time you want.', 'Tap *Something else* and use *Publish later*.'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Where does the picture go?', 'You add a picture, a line-up and a ticket link to the event afterwards.'],
            ['Who hears about it?', 'People who follow you get a notification. Everyone else finds it in *Discover*.'],
            ['When is it online?', 'We take a quick look at your first 3 entries. After that everything is there at once.'],
          ],
        },
      ],
      cta: { title: 'What’s on at yours?', line: 'Three questions and your guests know too.', label: 'Open My Place' },
    },
  },
  {
    slug: 'cancel-an-event',
    topic: 'partners',
    words: 'absagen verschieben ausverkauft abendkasse fällt aus cancel postpone sold out move reschedule',
    to: '/manage',
    early: true,
    next: ['add-an-event', 'opening-hours'],
    de: {
      title: 'Das Event fällt aus, verschiebt sich oder ist ausverkauft.',
      short: 'Öffne es in „Mein Place“ und änder es dort. Fällt es aus oder verschiebt es sich, sagen wir allen Bescheid, die es mit Konto eingeplant oder gemerkt haben.',
      body: [
        {
          kind: 'look',
          title: 'Was ist passiert?',
          rows: [
            ['Es fällt aus', 'Gäste sehen sofort, dass es abgesagt ist.', 'Tipp auf *Absagen*, auf Wunsch mit Grund. Versehen? *Absage zurücknehmen*.'],
            ['Es verschiebt sich', 'Der neue Beginn steht gleich überall.', 'Änder *Beginn* und speicher.'],
            ['Es ist ausverkauft', 'So kommt niemand umsonst.', 'Stell unter *Tickets* auf *Ausverkauft* oder *Nur Abendkasse*.'],
            ['Nur ein Termin einer Serie fällt aus', 'Die anderen Termine laufen weiter.', 'Wähl bei diesem Termin *Fällt aus*.'],
          ],
        },
        {
          kind: 'table',
          title: 'Wann geben wir Bescheid?',
          heads: ['Mitteilung'],
          rows: [
            ['Absage', '+'],
            ['Neuer Place', '+'],
            ['Beginn mindestens 30 Minuten anders', '+'],
            ['Kleinere Änderung', '-'],
          ],
        },
        { kind: 'notes', notes: [['Vertippt?', 'Die Mitteilung geht erst etwa zehn Minuten nach der Änderung raus. So lange kannst du es noch richtigstellen.']] },
      ],
      cta: { title: 'Je früher, desto besser.', line: 'Zwei Tipps, und alle wissen Bescheid.', label: 'Mein Place öffnen' },
    },
    en: {
      title: 'The event is cancelled, moved or sold out.',
      short: 'Open it in “My Place” and change it there. If it’s cancelled or moved, we tell everyone with an account who planned or saved it.',
      body: [
        {
          kind: 'look',
          title: 'What happened?',
          rows: [
            ['It’s cancelled', 'Guests see right away that it’s off.', 'Tap *Cancel event*, with a reason if you like. A mistake? *Undo cancellation*.'],
            ['It’s moved', 'The new start shows everywhere at once.', 'Change *Start* and save.'],
            ['It’s sold out', 'So nobody comes for nothing.', 'Set *Tickets* to *Sold out* or *Only at the door*.'],
            ['Only one date of a series is off', 'The other dates go on.', 'Choose *Skip* on that date.'],
          ],
        },
        {
          kind: 'table',
          title: 'When do we tell people?',
          heads: ['Notification'],
          rows: [
            ['Cancellation', '+'],
            ['New Place', '+'],
            ['Start moves by at least 30 minutes', '+'],
            ['Smaller change', '-'],
          ],
        },
        { kind: 'notes', notes: [['Mistyped?', 'The message only goes out about ten minutes after the change. Until then you can still put it right.']] },
      ],
      cta: { title: 'The sooner, the better.', line: 'Two taps and everyone knows.', label: 'Open My Place' },
    },
  },
  {
    slug: 'opening-hours',
    topic: 'partners',
    words: 'heute zu geschlossen feiertag urlaub closed holiday öffnungszeiten ändern bild beschreibung profil picture',
    to: '/manage',
    early: true,
    next: ['cancel-an-event', 'your-link'],
    de: {
      title: 'Wie ändere ich Öffnungszeiten, Bild oder Beschreibung?',
      short: 'In „Mein Place“ unter „Place“, „Dein Profil“. Für heute allein geht es schneller über „Heute“.',
      body: [
        {
          kind: 'look',
          title: 'Was ist anders?',
          rows: [
            ['Nur heute', 'Heute früher zu, länger offen oder ganz geschlossen.', 'Tipp in *Heute* auf *Heute anders offen* und wähl *Heute zu* oder *Andere Zeiten*.'],
            ['Feiertag oder Urlaub', 'Einzelne Tage im Voraus.', 'Trag sie unter *Besondere Tage* ein.'],
            ['Jede Woche', 'Deine normalen Zeiten.', 'Tipp sie in *Dein Profil* an und speicher.'],
            ['Nie zu, wie ein Park', 'Es gibt keine Öffnungszeiten.', 'Schalt bei den Öffnungszeiten *Durchgehend offen* ein.'],
            ['Nur offen, wenn etwas ist', 'Ohne Event ist bei dir zu.', 'Schalt *Nur bei Events offen* ein.'],
          ],
        },
        {
          kind: 'table',
          title: 'Wann sehen es die Gäste?',
          heads: ['Sofort', 'Nach kurzer Prüfung'],
          rows: [
            ['Öffnungszeiten', '+', '-'],
            ['Bilder', '+', '-'],
            ['Name', '-', '+'],
            ['Adresse', '-', '+'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['Was passiert bei „Heute zu“?', 'mitda schlägt vor, die Events von heute abzusagen und die Deals bis morgen zu pausieren. Was bleiben soll, hakst du ab.'],
            ['Welche Bilder gehen?', 'JPG, PNG oder WebP, höchstens 5 MB.'],
          ],
        },
      ],
      cta: { title: 'Stimmt alles bei dir?', line: 'Niemand steht gern vor einer geschlossenen Tür.', label: 'Mein Place öffnen' },
    },
    en: {
      title: 'How do I change opening hours, picture or description?',
      short: 'In “My Place” under “Place”, “Your profile”. For today alone, “Today” is quicker.',
      body: [
        {
          kind: 'look',
          title: 'What’s different?',
          rows: [
            ['Just today', 'Closing earlier, staying open longer or closed altogether.', 'Tap *Different hours today* under *Today* and choose *Closed today* or *Other times*.'],
            ['A holiday or a break', 'Single days in advance.', 'Add them under *Special days*.'],
            ['Every week', 'Your normal hours.', 'Tap them in *Your profile* and save.'],
            ['Never closed, like a park', 'There are no opening hours.', 'Turn on *Open around the clock* in the opening hours.'],
            ['Only open when something’s on', 'Without an event you’re closed.', 'Turn on *Only open for events*.'],
          ],
        },
        {
          kind: 'table',
          title: 'When do guests see it?',
          heads: ['At once', 'After a quick check'],
          rows: [
            ['Opening hours', '+', '-'],
            ['Pictures', '+', '-'],
            ['Name', '-', '+'],
            ['Address', '-', '+'],
          ],
        },
        {
          kind: 'notes',
          notes: [
            ['What happens with “Closed today”?', 'mitda suggests cancelling today’s events and pausing the deals until tomorrow. Untick whatever should stay.'],
            ['Which pictures work?', 'JPG, PNG or WebP, 5 MB at most.'],
          ],
        },
      ],
      cta: { title: 'Is everything right at yours?', line: 'Nobody likes standing at a closed door.', label: 'Open My Place' },
    },
  },
  {
    slug: 'your-link',
    topic: 'partners',
    words: 'bio instagram linktree adresse url @ qr code schild aushang drucken print sign website farbe logo',
    to: '/manage',
    early: true,
    read: '/for-places',
    next: ['opening-hours', 'team'],
    de: {
      title: 'Wie richte ich den Link für meine Bio ein?',
      short: 'In „Mein Place“ unter „Place“, „Dein Link“. Danach bist du unter mitda.de/@deinname zu finden.',
      body: [
        {
          kind: 'steps',
          title: 'Vier Schritte, eine Adresse.',
          steps: [
            { title: 'Namen wählen', text: '3 bis 30 Zeichen: Buchstaben, Ziffern und Bindestriche.' },
            { title: 'Aussehen festlegen', text: 'Such dir Farbe, Logo und einen Satz aus.' },
            { title: 'Das Wichtigste nach oben', text: 'Dein nächstes Event, dein Deal oder dein erster eigener Link.' },
            { title: 'Eigene Links dazu', text: 'Bis zu 12, zum Beispiel Speisekarte oder Reservierung. Dann nur noch sichern.', see: { kind: 'button', label: 'Speichern' } },
          ],
        },
        { kind: 'watch', icon: 'link', title: 'Überleg dir den Namen gut.', text: 'Änderst du ihn später, funktioniert der alte Link nicht mehr. Auch nicht auf gedruckten Sachen.' },
        { kind: 'notes', notes: [['Gibt es das auch zum Aufhängen?', 'Ja. Gleich daneben findest du das *Schild mit QR-Code* für Tür oder Tisch.'], ['Wo kommt der Link hin?', 'Zum Beispiel in deine Bio auf Instagram. Neue Events stehen dort dann von selbst.']] },
      ],
      cta: { title: 'Ein Link, immer aktuell.', line: 'Einmal einrichten, nie wieder die Bio ändern.', label: 'Mein Place öffnen' },
    },
    en: {
      title: 'How do I set up the link for my bio?',
      short: 'In “My Place” under “Place”, “Your link”. After that people find you at mitda.de/@yourname.',
      body: [
        {
          kind: 'steps',
          title: 'Four steps, one address.',
          steps: [
            { title: 'Choose a name', text: '3 to 30 characters: letters, digits and hyphens.' },
            { title: 'Pick the look', text: 'Choose a colour, a logo and a sentence.' },
            { title: 'Put the main thing on top', text: 'Your next event, your deal or your first own link.' },
            { title: 'Add your own links', text: 'Up to 12, the menu or bookings for example. Then just save.', see: { kind: 'button', label: 'Save' } },
          ],
        },
        { kind: 'watch', icon: 'link', title: 'Think about the name.', text: 'If you change it later, the old link stops working. On printed things too.' },
        { kind: 'notes', notes: [['Is there one to put up?', 'Yes. Right next to it is the *Sign with QR code* for the door or the table.'], ['Where does the link go?', 'Into your Instagram bio, for example. New events then show up there by themselves.']] },
      ],
      cta: { title: 'One link, always up to date.', line: 'Set it up once and never change the bio again.', label: 'Open My Place' },
    },
  },
  {
    slug: 'team',
    topic: 'partners',
    words: 'mitarbeiter einladen rolle inhaber manager personal rechte invite role staff permissions entfernen',
    to: '/manage',
    early: true,
    next: ['check-a-deal', 'your-link'],
    de: {
      title: 'Wie hole ich mein Team dazu?',
      short: 'In „Mein Place“ unter „Place“, „Team“. Jede Person bekommt ihren eigenen Einladungslink.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Einladen', text: 'Tipp auf *Einladen* und wähl eine Rolle.' },
            { title: 'Link weitergeben', text: 'Schick ihn oder zeig den QR-Code. Er gilt 7 Tage und für eine Person.', see: { kind: 'button', label: 'Link erstellen' } },
          ],
        },
        {
          kind: 'table',
          title: 'Welche Rolle darf was?',
          heads: ['Personal', 'Manager:in', 'Inhaber:in'],
          rows: [
            ['Zeichen von heute sehen', '+', '+', '+'],
            ['Einlösungen sehen', '+', '+', '+'],
            ['Place, Events und Deals pflegen', '-', '+', '+'],
            ['Team einladen und ändern', '-', '-', '+'],
          ],
        },
        { kind: 'notes', notes: [['Jemand hört auf?', 'Tipp die Person unter *Team* an und dann auf *Entfernen*. Das können nur Inhaber:innen.'], ['Welche Rolle für die Bar?', '*Personal*. Damit sieht man alles, um Deals zu prüfen, und kann nichts verstellen.']] },
      ],
      cta: { title: 'Wer steht heute an der Bar?', line: 'Einladen, bevor die erste Gruppe kommt.', label: 'Mein Place öffnen' },
    },
    en: {
      title: 'How do I add my team?',
      short: 'In “My Place” under “Place”, “Team”. Every person gets their own invite link.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Invite', text: 'Tap *Invite* and choose a role.' },
            { title: 'Pass the link on', text: 'Send it or show the QR code. It’s valid for 7 days and for one person.', see: { kind: 'button', label: 'Create link' } },
          ],
        },
        {
          kind: 'table',
          title: 'Which role can do what?',
          heads: ['Staff', 'Manager', 'Owner'],
          rows: [
            ['See today’s sign', '+', '+', '+'],
            ['See redemptions', '+', '+', '+'],
            ['Look after Place, events and deals', '-', '+', '+'],
            ['Invite and change the team', '-', '-', '+'],
          ],
        },
        { kind: 'notes', notes: [['Someone’s leaving?', 'Tap the person under *Team*, then *Remove*. Only owners can do that.'], ['Which role for the bar?', '*Staff*. It shows everything needed to check deals and can’t change your listing.']] },
      ],
      cta: { title: 'Who’s behind the bar tonight?', line: 'Invite them before the first group arrives.', label: 'Open My Place' },
    },
  },
  {
    slug: 'leave-mitda',
    topic: 'partners',
    words: 'kündigen beenden löschen austragen cancel leave remove listing vertrag',
    to: '/manage',
    early: true,
    read: '/legal/partners',
    next: ['partner-costs', 'create-a-deal'],
    de: {
      title: 'Wie beende ich die Zusammenarbeit?',
      short: 'Mit einer Nachricht an uns, jederzeit. Eine Laufzeit gibt es nicht.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Schreiben Sie uns', text: 'Per Mail oder in „Mein Place“ unter *Nachrichten*. Ein Satz reicht.' },
            { title: 'Wir räumen auf', text: 'Wir nehmen Ihre Deals und Events heraus.' },
          ],
        },
        {
          kind: 'table',
          title: 'Pause oder Ende?',
          heads: ['Pause', 'Ende'],
          rows: [
            ['So geht’s', 'Deals selbst pausieren', 'Nachricht an uns'],
            ['Ihre Deals', 'warten auf Sie', 'sind weg'],
            ['Ihre Events', 'bleiben online', 'sind weg'],
            ['Zurückkommen', 'mit einem Schalter', 'mit einer Nachricht'],
          ],
        },
        { kind: 'notes', notes: [['Verschwindet mein Place ganz?', 'Ein sachlicher Eintrag kann stehen bleiben, ohne Ihre Bilder und Texte.']] },
      ],
      cta: { title: 'Reicht Ihnen eine Pause?', line: 'Jeder Deal lässt sich einzeln anhalten.', label: 'Mein Place öffnen' },
    },
    en: {
      title: 'How do I end the partnership?',
      short: 'With a message to us, any time. There’s no minimum term.',
      body: [
        {
          kind: 'steps',
          steps: [
            { title: 'Write to us', text: 'By email or in “My Place” under *Messages*. One sentence is enough.' },
            { title: 'We tidy up', text: 'We take out your deals and events.' },
          ],
        },
        {
          kind: 'table',
          title: 'A break or the end?',
          heads: ['Break', 'End'],
          rows: [
            ['How it works', 'pause the deals yourself', 'message to us'],
            ['Your deals', 'wait for you', 'are gone'],
            ['Your events', 'stay online', 'are gone'],
            ['Coming back', 'with one switch', 'with a message'],
          ],
        },
        { kind: 'notes', notes: [['Will my Place disappear completely?', 'A factual listing may stay, without your pictures and texts.']] },
      ],
      cta: { title: 'Would a break be enough?', line: 'Every deal can be paused on its own.', label: 'Open My Place' },
    },
  },
];
