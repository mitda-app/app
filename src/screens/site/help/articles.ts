// The help centre's articles (docs/tech/SITE.md "Help"): plain data, so the page, the search, the sitemap and the test read
// one list. Every step names the button as the app does: change the app, change the line. `*…*` is a button or a place to tap.
// Guests are "du". Places are "Sie" until they have an account and "du" in Mein Place (docs/design/BRAND.md "Address").

/** `short` answers the question by itself; `steps` in the order they are done; `notes` are what else can matter. */
export type HelpText = { title: string; short: string; steps?: readonly string[]; notes?: readonly string[] };
export type HelpTopic = 'start' | 'plan' | 'deals' | 'out' | 'account' | 'partners';
export type HelpArticle = {
  slug: string;
  topic: HelpTopic;
  /** Words people search with that the text does not say, in both languages. */
  words?: string;
  /** Where in the app this is done: a button, once the app is out (and always in the app). */
  app?: string;
  /** A page of the public site that goes with it. */
  site?: '/get' | '/for-places/start' | '/for-organizers' | '/legal/partners' | '/legal/privacy' | '/for-places';
  de: HelpText;
  en: HelpText;
};

export const HELP_TOPICS: readonly HelpTopic[] = ['start', 'plan', 'deals', 'out', 'account', 'partners'];
/** What stands under "Oft gefragt". */
export const HELP_TOP = ['no-account', 'start-a-vote', 'redeem-a-deal', 'no-sign-in-mail', 'last-ride-home', 'delete-account'] as const;

export const HELP: readonly HelpArticle[] = [
  // ── Loslegen ──────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    slug: 'get-the-app',
    topic: 'start',
    words: 'installieren download laden app store google play iphone android kosten preis abo price subscription install',
    site: '/get',
    de: {
      title: 'Wo bekomme ich mitda, und was kostet es?',
      short: 'Nichts. mitda ist kostenlos, ohne Abo und ohne Testphase. Alle Wege zur App stehen auf mitda.de/get.',
      notes: ['Ist mitda auf deinem Handy noch nicht zu haben, kannst du auf der Startseite deine Adresse eintragen. Du bekommst genau eine Mail, wenn es so weit ist.', 'Abstimmen kannst du immer im Browser, dafür brauchst du keine App.'],
    },
    en: {
      title: 'Where do I get mitda, and what does it cost?',
      short: 'Nothing. mitda is free, with no subscription and no trial. Every way to the app is on mitda.de/get.',
      notes: ['If mitda isn’t available on your phone yet, leave your address on the start page. You get exactly one email when it is.', 'You can always vote in the browser, no app needed.'],
    },
  },
  {
    slug: 'no-account',
    topic: 'start',
    words: 'anmelden registrieren gast login register guest sign up',
    de: {
      title: 'Brauche ich ein Konto?',
      short: 'Zum Stöbern, Planen und Abstimmen nicht. Ein Konto brauchst du erst, wenn sich mitda etwas für dich merken soll.',
      notes: [
        'Ohne Konto: suchen, einen Plan bauen und teilen, abstimmen, auf Einladungen antworten, Überrasch mich und der Heimweg.',
        'Mit Konto: Deals sichern, merken, folgen, Einladungen und offene Runden, deine Crew und Mitteilungen.',
        'Fehlt das Konto, fragt mitda in dem Moment danach.',
      ],
    },
    en: {
      title: 'Do I need an account?',
      short: 'Not for browsing, planning and voting. You only need one when mitda should remember something for you.',
      notes: [
        'Without an account: search, build and share a plan, vote, answer invitations, Surprise me and the way home.',
        'With an account: claim deals, save, follow, invitations and open rounds, your crew and notifications.',
        'If you need one, mitda asks at that moment.',
      ],
    },
  },
  {
    slug: 'sign-in',
    topic: 'start',
    words: 'login einloggen passwort password apple google email code registrieren konto erstellen',
    app: '/account',
    de: {
      title: 'Wie melde ich mich an?',
      short: 'Mit Apple, mit Google oder mit deiner E-Mail-Adresse. Ein Passwort gibt es nicht.',
      steps: ['Öffne *Konto*.', 'Tipp auf *Mit Apple anmelden* oder *Mit Google anmelden*. Oder gib deine Adresse ein und tipp auf *Anmeldelink schicken*.', 'Öffne den Link aus der Mail auf demselben Handy oder im selben Browser, oder tipp den 6-stelligen Code aus der Mail ein.'],
      notes: ['Link und Code gelten 10 Minuten und nur einmal.', 'Auf Android gibt es Google und E-Mail, Apple nicht.'],
    },
    en: {
      title: 'How do I sign in?',
      short: 'With Apple, with Google or with your email address. There is no password.',
      steps: ['Open *Account*.', 'Tap *Sign in with Apple* or *Sign in with Google*. Or enter your address and tap *Send sign-in link*.', 'Open the link from the email on the same phone or in the same browser, or type in the 6-digit code from the email.'],
      notes: ['Link and code are valid for 10 minutes and work once.', 'Android has Google and email, but not Apple.'],
    },
  },
  {
    slug: 'no-sign-in-mail',
    topic: 'start',
    words: 'keine mail spam link abgelaufen funktioniert nicht code falsch login problem expired not working',
    app: '/account',
    de: {
      title: 'Die Anmeldemail kommt nicht, oder der Link geht nicht.',
      short: 'Schau zuerst im Spam-Ordner nach. Meistens liegt sie dort, oder der Link wurde in einem anderen Browser geöffnet.',
      steps: ['Prüf, ob die Adresse stimmt. Wenn nicht: *Andere Adresse nehmen*.', 'Such in Spam und Werbung nach einer Mail von mitda.', 'Schick dir den Link noch mal. Es gilt immer die neueste Mail.', 'Geht der Link nicht, nimm den 6-stelligen Code aus derselben Mail und gib ihn dort ein, wo du dich anmelden willst.'],
      notes: ['Link und Code funktionieren nur in der App oder dem Browser, in dem du sie angefordert hast.', 'Nach 5 falschen Versuchen ist ein Code verbraucht. Dann hilft eine neue Mail.', 'Wegwerfadressen nehmen wir nicht an.'],
    },
    en: {
      title: 'The sign-in email doesn’t arrive, or the link doesn’t work.',
      short: 'Check your spam folder first. It’s usually there, or the link was opened in a different browser.',
      steps: ['Check that the address is right. If not: *Use another address*.', 'Look for an email from mitda in spam and promotions.', 'Send yourself the link again. The newest email is the one that counts.', 'If the link doesn’t work, take the 6-digit code from the same email and enter it where you want to sign in.'],
      notes: ['Link and code only work in the app or browser where you asked for them.', 'After 5 wrong tries a code is used up. A new email helps.', 'We don’t accept throwaway addresses.'],
    },
  },
  {
    slug: 'surprise-me',
    topic: 'start',
    words: 'idee vorschlag zufall keine ahnung idea random suggestion würfeln schütteln budget',
    app: '/surprise',
    de: {
      title: 'Was macht „Überrasch mich“?',
      short: 'Es baut euch einen ganzen Abend. Du sagst, wie viele ihr seid, was es kosten darf, wann es losgeht und wonach euch ist.',
      steps: ['Tipp in *Entdecken* oder *Pläne* auf *Überrasch mich*.', 'Stell Gruppe, Budget, Beginn und Stimmung ein.', 'Gefällt dir der Abend nicht, tipp auf *Neu mischen*.', 'Mit *Das machen wir* fragst du deine Leute per Link.'],
    },
    en: {
      title: 'What does “Surprise me” do?',
      short: 'It builds a whole evening for you. You say how many you are, what it may cost, when it starts and what you’re in the mood for.',
      steps: ['Tap *Surprise me* in *Discover* or *Plans*.', 'Set group, budget, start and mood.', 'If you don’t like the evening, tap *Shuffle again*.', 'With *Let’s do this* you ask your people by link.'],
    },
  },

  // ── Planen und abstimmen ──────────────────────────────────────────────────────────────────────────────────────────
  {
    slug: 'start-a-vote',
    topic: 'plan',
    words: 'abstimmung umfrage whatsapp gruppe link teilen poll share group plan erstellen',
    app: '/plans',
    de: {
      title: 'Wie starte ich eine Abstimmung?',
      short: 'Sammle bis zu 5 Events oder Places und schick deinen Leuten den Link. Sie stimmen im Browser ab.',
      steps: ['Tipp bei einem Event oder Place auf das Plus. Das geht 1 bis 5 Mal.', 'Tipp auf *Wer ist mitda?*', 'Tipp auf *Link zur Abstimmung teilen* und schick ihn in eure Gruppe.'],
      notes: ['Mit nur einem Vorschlag wird daraus ein Ja oder Nein.', 'Ein Konto brauchst du dafür nicht.', 'Klickt in deiner Gruppe niemand auf Links, nimm *Als Bild & Text teilen*.'],
    },
    en: {
      title: 'How do I start a vote?',
      short: 'Collect up to 5 events or Places and send your people the link. They vote in the browser.',
      steps: ['Tap the plus on an event or Place. You can do that 1 to 5 times.', 'Tap *Who’s in?*', 'Tap *Share the vote link* and send it to your group.'],
      notes: ['With a single suggestion it becomes a yes or no.', 'You don’t need an account.', 'If nobody in your group taps links, use *Share as image & text*.'],
    },
  },
  {
    slug: 'vote-by-link',
    topic: 'plan',
    words: 'abstimmen antwort ändern browser ohne app change answer without app name',
    de: {
      title: 'Wie stimme ich ab, und kann ich es mir anders überlegen?',
      short: 'Link öffnen, alles antippen, was dir passt, Namen eintragen, fertig. Ändern geht, bis der Plan feststeht.',
      steps: ['Öffne den Link aus dem Chat.', 'Tipp alles an, was für dich geht. Mehreres ist erlaubt.', 'Schreib deinen Namen dazu und tipp auf *Fertig*.'],
      notes: ['Anders überlegt? Öffne den Link noch mal im selben Browser und tipp um.', 'Passt gar nichts: *Ich kann diesmal nicht*.', 'Alle mit dem Link sehen, wer wofür gestimmt hat.'],
    },
    en: {
      title: 'How do I vote, and can I change my mind?',
      short: 'Open the link, tap everything that suits you, enter your name, done. You can change it until the plan is settled.',
      steps: ['Open the link from the chat.', 'Tap everything that works for you. More than one is fine.', 'Add your name and tap *Done*.'],
      notes: ['Changed your mind? Open the link again in the same browser and tap again.', 'If nothing works: *I can’t make it this time*.', 'Everyone with the link sees who voted for what.'],
    },
  },
  {
    slug: 'settle-a-plan',
    topic: 'plan',
    words: 'festlegen festmachen entscheiden gleichstand unentschieden löschen ändern münze tie decide delete change options',
    app: '/plans',
    de: {
      title: 'Wie steht der Plan am Ende fest?',
      short: 'Wer den Plan gemacht hat, tippt auf „Festmachen“. Die meisten Stimmen gewinnen.',
      steps: ['Öffne deinen Plan in *Pläne*.', 'Tipp auf *Festmachen*, sobald mindestens eine Person Ja gesagt hat.', 'Steht es zwischen zweien gleich, entscheidet *Münze werfen*.'],
      notes: ['Ein festgemachter Plan lässt sich nicht wieder öffnen.', 'Vorschläge tauschen geht nach dem Teilen nicht mehr. Dann hilft nur *Plan löschen* und neu anfangen.', 'Eine Frist gibt es nicht. Die Abstimmung endet von selbst, wenn der Abend vorbei ist.'],
    },
    en: {
      title: 'How does the plan get settled?',
      short: 'Whoever made the plan taps “Make it final”. Most votes win.',
      steps: ['Open your plan in *Plans*.', 'Tap *Make it final* once at least one person said yes.', 'If two are tied, *Toss the coin* decides.'],
      notes: ['A final plan can’t be reopened.', 'Suggestions can’t be swapped after sharing. The only way is *Delete plan* and starting over.', 'There is no deadline. The vote ends by itself once the evening is over.'],
    },
  },
  {
    slug: 'vote-into-the-app',
    topic: 'plan',
    words: 'link einfügen abstimmung in app holen paste plan fehlt missing',
    app: '/plans',
    de: {
      title: 'Ich habe im Browser abgestimmt. Wie kommt der Plan in die App?',
      short: 'Tipp den Link im Chat noch mal an, wenn die App installiert ist. Dann öffnet er sich dort und steht in „Pläne“.',
      notes: ['Oder kopier den Link: Solange *Pläne* leer ist, steht ganz unten *Link einfügen*.', 'Bist du im Browser und in der App mit demselben Konto angemeldet, sind deine Pläne auf beiden Seiten da.'],
    },
    en: {
      title: 'I voted in the browser. How do I get the plan into the app?',
      short: 'Tap the link in the chat again once the app is installed. It opens there and shows up in “Plans”.',
      notes: ['Or copy the link: while *Plans* is empty, *Paste a link* is at the very bottom.', 'If you’re signed in with the same account in the browser and the app, your plans are in both.'],
    },
  },
  {
    slug: 'invite-people',
    topic: 'plan',
    words: 'einladung party geburtstag zuhause adresse birthday invitation home absagen',
    app: '/gather',
    de: {
      title: 'Wie lade ich zu etwas Eigenem ein?',
      short: 'Geburtstag, Kochabend, Fußball im Park: Du legst es an und schickst einen Link. Antworten geht ohne Konto.',
      steps: ['Öffne *Pläne* und tipp auf das Plus oder *Selbst was starten*.', 'Sag, was du vorhast, wann es losgeht und wo: *In einem Place*, *Draußen* oder *Bei mir*.', 'Tipp auf *Leute einladen* und dann auf *Link teilen*.'],
      notes: ['Deine Adresse und die Namen der Gäste sieht nur, wer zugesagt hat. Schick den Link also nur Leuten, die kommen dürfen.', 'Zum Anlegen brauchst du ein Konto. Es geht für die nächsten 7 Tage.', '*Absagen* gilt endgültig. Wer angemeldet zugesagt hat, bekommt Bescheid.'],
    },
    en: {
      title: 'How do I invite people to something of my own?',
      short: 'A birthday, a cooking night, football in the park: you set it up and send a link. Answering needs no account.',
      steps: ['Open *Plans* and tap the plus or *Start something yourself*.', 'Say what you’re up to, when it starts and where: *At a Place*, *Outside* or *At mine*.', 'Tap *Invite people*, then *Share link*.'],
      notes: ['Your address and the guests’ names are only shown to people who said yes. So only send the link to people who may come.', 'You need an account to set it up. It works for the next 7 days.', '*Call it off* is final. Signed-in guests who said yes are told.'],
    },
  },

  // ── Deals ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    slug: 'redeem-a-deal',
    topic: 'deals',
    words: 'gutschein rabatt aufs haus einlösen sichern aktivieren voucher discount claim runde',
    de: {
      title: 'Wie löse ich einen Gruppen-Deal ein?',
      short: 'Erst sichern, dann vor dem Personal aktivieren. Eine Person macht das für die ganze Gruppe.',
      steps: ['Öffne das Event oder den Place und tipp auf *Deal sichern*.', 'Sag, wie viele ihr seid. Der Deal ist jetzt 15 Minuten für euch reserviert.', 'Geht zusammen zum Personal und aktiviert ihn erst dort: *Gedrückt halten zum Aktivieren*.', 'Zeig dein Handy. Das Personal vergleicht das Zeichen von heute, fertig.'],
      notes: ['Aktiviert ist er 10 Minuten zu sehen. Danach ist er eingelöst, auch wenn ihr ihn nicht gezeigt habt.', 'Aktivieren geht nur im Place selbst. Dafür braucht mitda kurz deinen genauen Standort; gespeichert wird er nicht.', 'Doch nicht? Vor dem Aktivieren gibst du ihn mit *Freigeben* zurück.', 'Du brauchst ein Konto und Internet.'],
    },
    en: {
      title: 'How do I redeem a group deal?',
      short: 'Claim it first, then activate it in front of the staff. One person does it for the whole group.',
      steps: ['Open the event or Place and tap *Claim deal*.', 'Say how many you are. The deal is now held for you for 15 minutes.', 'Go to the staff together and only activate it there: *Hold to activate*.', 'Show your phone. The staff compare today’s sign, done.'],
      notes: ['Once activated it shows for 10 minutes. After that it’s redeemed, even if you didn’t show it.', 'It can only be activated at the Place itself. mitda needs your precise location for a moment; it isn’t stored.', 'Changed your mind? Before activating, *Give it back* returns it.', 'You need an account and internet.'],
    },
  },
  {
    slug: 'deal-not-working',
    topic: 'deals',
    words: 'geht nicht ausgegraut schon eingelöst alle weg standort fehler location error redeemed gone',
    de: {
      title: 'Warum kann ich den Deal nicht sichern oder aktivieren?',
      short: 'Meistens läuft er gerade nicht, ihr seid zu wenige, oder das Handy gibt nur den ungefähren Standort frei.',
      notes: [
        '*Deal verfügbar in …*: Er gilt nur an bestimmten Abenden oder Uhrzeiten.',
        '*Schon eingelöst* oder *Wieder ab …*: Du hattest ihn schon. Üblich sind 14 Tage Pause, der Place kann das ändern.',
        '*Gerade alle weg*: Das Kontingent ist aufgebraucht. Lässt jemand seinen Deal verfallen, wird wieder einer frei.',
        'Zu wenige: Ein Deal gilt erst ab der Gruppengröße, die dabeisteht.',
        'Zu weit weg: Aktivieren geht erst im Place. Erlaub mitda in den Handy-Einstellungen den genauen Standort.',
        'Die 15 Minuten sind um: Sicher ihn einfach neu.',
      ],
    },
    en: {
      title: 'Why can’t I claim or activate the deal?',
      short: 'Usually it isn’t running right now, you’re too few, or your phone only shares an approximate location.',
      notes: [
        '*Deal available in …*: It’s only valid on certain nights or hours.',
        '*Already redeemed* or *Again from …*: You’ve had it before. A 14-day break is usual, the Place can change that.',
        '*All gone for now*: The allowance is used up. If someone lets theirs lapse, one becomes free again.',
        'Too few: A deal needs the group size that is stated with it.',
        'Too far away: You can only activate at the Place. Allow mitda your precise location in the phone’s settings.',
        'The 15 minutes are over: Just claim it again.',
      ],
    },
  },
  {
    slug: 'deals-and-age',
    topic: 'deals',
    words: 'alkohol alter jugendschutz unter 18 geburtsdatum falsch age alcohol birthday wrong ausweis id',
    app: '/age',
    de: {
      title: 'Warum fragt mitda nach meinem Alter?',
      short: 'Weil manche Deals Alkohol enthalten. mitda fragt erst, wenn du so einen Deal ansiehst, und nur nach Monat und Jahr.',
      notes: ['Auf der Karte steht schon, ab wann ein Deal gilt.', 'Bist du zu jung, siehst du die alkoholfreie Variante, wenn der Place eine anbietet.', 'Auch offene Runden fragen danach: Unter 18 und ab 18 bleiben dort unter sich.', 'Dein Alter steht unter *Konto*, *Für dich*, *Alter*. Mit einem Konto kannst du danach nicht mehr zwischen unter 18 und ab 18 wechseln. Vertippt? Schreib uns.', 'Den Ausweis kann das Personal trotzdem sehen wollen.'],
    },
    en: {
      title: 'Why does mitda ask for my age?',
      short: 'Because some deals include alcohol. mitda only asks when you look at one, and only for month and year.',
      notes: ['The card already says from what age a deal is.', 'If you’re too young, you see the alcohol-free version when the Place offers one.', 'Open rounds ask as well: under 18 and 18+ stay among themselves there.', 'Your age is under *Account*, *For you*, *Age*. With an account you can’t switch between under 18 and 18+ afterwards. Mistyped? Write to us.', 'The staff may still ask for your ID.'],
    },
  },

  // ── Unterwegs ─────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    slug: 'last-ride-home',
    topic: 'out',
    words: 'bahn bus zug nachtbus heimweg haltestelle erinnerung train tram night reminder verspätung delay',
    app: '/home',
    de: {
      title: 'Wie finde ich die letzte Bahn nach Hause?',
      short: 'Sie steht bei jedem Event und jedem Place unter „Wie komm ich heim?“. Einmal musst du sagen, wo zuhause ist.',
      steps: ['Tipp auf *Heimweg einrichten* und gib Adresse, Haltestelle oder Ort ein.', 'Wähl, wann du loswillst: *Jetzt*, *Zum Ende* oder eine *Uhrzeit*.', 'Schalt in der App *Erinnere mich um …* ein. Etwa 30 Minuten, bevor du losmusst, meldet sich mitda.'],
      notes: ['*Mit Echtzeit* heißt, dass Verspätungen schon drin sind. *Laut Fahrplan* heißt, dass sie fehlen können.', 'Der Fahrplan gilt für Sachsen. Fahrten über 2,5 Stunden zeigen wir nicht.', 'Dein Zuhause bleibt auf deinem Handy. Nur solange eine Erinnerung läuft, kennt unser Server es auf etwa 100 Meter genau.'],
    },
    en: {
      title: 'How do I find the last ride home?',
      short: 'It’s on every event and every Place under “Getting home”. You only have to say once where home is.',
      steps: ['Tap *Set up your way home* and enter an address, stop or town.', 'Choose when you want to leave: *Now*, *At the end* or a *Time*.', 'In the app, switch on *Remind me at …*. mitda tells you about 30 minutes before you have to leave.'],
      notes: ['*Live* means delays are already included. *Timetable* means they may be missing.', 'The timetable covers Saxony. We don’t show trips over 2.5 hours.', 'Your home stays on your phone. Only while a reminder is on does our server know it, to within about 100 metres.'],
    },
  },
  {
    slug: 'open-rounds',
    topic: 'out',
    words: 'allein leute kennenlernen mitkommen solo alone meet people runde',
    de: {
      title: 'Ich bin allein. Wie komme ich zu einer Gruppe?',
      short: 'Bei manchen Events nehmen Gruppen Leute mit. Das heißt „Offene Runde“ und steht direkt beim Event.',
      steps: ['Öffne ein Event und schau unter *Offene Runden*.', 'Tipp auf *Mitkommen*. Die Gruppe sagt Ja oder Nein.', 'Nach einem Ja siehst du, wer dabei ist und wo ihr euch trefft.'],
      notes: ['Du brauchst ein Konto, einen Namen und musst mindestens 14 sein. Unter 18 und ab 18 bleiben unter sich.', 'Selbst eine aufmachen: *Runde aufmachen* beim Event.', 'Lieber allein los? Der Filter *Auch solo* zeigt, wo das gut geht.', 'Fühlst du dich unwohl: In der Runde findest du unter *Hilfe* Notrufnummern, und im Menü kannst du jemanden melden.'],
    },
    en: {
      title: 'I’m on my own. How do I find a group?',
      short: 'At some events, groups take people along. It’s called an “open round” and stands right with the event.',
      steps: ['Open an event and look under *Open rounds*.', 'Tap *Come along*. The group says yes or no.', 'After a yes you see who’s in and where you meet.'],
      notes: ['You need an account, a name and to be at least 14. Under 18 and 18+ stay among themselves.', 'Open one yourself: *Open a round* on the event.', 'Rather go alone? The *Good solo* filter shows where that works well.', 'If you feel uneasy: the round has emergency numbers under *Help*, and you can report someone in the menu.'],
    },
  },
  {
    slug: 'crew',
    topic: 'out',
    words: 'freunde hinzufügen entfernen friends add remove unterwegs daheim blockieren block',
    app: '/crew',
    de: {
      title: 'Was ist meine Crew, und wer kommt da rein?',
      short: 'Die Leute, mit denen du wirklich losziehst. Rein kommt nur, wer Ja sagt.',
      steps: ['Habt ihr mit Konto über denselben Plan abgestimmt, tipp unter *Pläne*, *Deine Crew* auf *Fragen*. Crew seid ihr, sobald die andere Person Ja sagt.', 'Schneller geht’s dort mit *Jemanden dazuholen*: QR-Code zeigen oder Link schicken.', 'Die andere Person tippt auf *Bin dabei*.'],
      notes: ['Jemand fehlt unter *Mitgestimmt*? Unter 18 und ab 18 schlagen wir euch nicht gegenseitig vor. Mit QR-Code oder Link geht es trotzdem.', '*Ich bin heute unterwegs* sagt deiner Crew Bescheid, dass du draußen bist.', '*Bin daheim* sagt denen Bescheid, mit denen du unterwegs warst.', '*Entfernen* gilt für euch beide und für immer.', 'Ob deine Crew sieht, was du merkst, stellst du unter *Konto*, *Für dich* ein.'],
    },
    en: {
      title: 'What is my crew, and who gets in?',
      short: 'The people you actually go out with. Nobody gets in without a yes.',
      steps: ['If you both voted on the same plan with an account, tap *Ask* under *Plans*, *Your crew*. You’re crew once the other person says yes.', 'It’s quicker with *Bring someone in* there: show the QR code or send the link.', 'The other person taps *I’m in*.'],
      notes: ['Someone missing under *Voted together*? We don’t suggest under-18s and adults to each other. The QR code or link still works.', '*I’m out tonight* tells your crew that you’re out.', '*I’m home* tells the people you were out with.', '*Remove* counts for both of you, for good.', 'Whether your crew sees what you save is set under *Account*, *For you*.'],
    },
  },
  {
    slug: 'something-wrong',
    topic: 'out',
    words: 'falsch fehler melden öffnungszeiten stimmt nicht report wrong illegal beschwerde person belästigung harassment',
    de: {
      title: 'Etwas stimmt nicht. Wo melde ich das?',
      short: 'Direkt auf der Seite, um die es geht. Das dauert zehn Sekunden und geht ohne Konto.',
      steps: ['Öffne das Event, den Place oder die Einladung.', 'Tipp oben auf die drei Punkte und dann auf *Stimmt was nicht?*', 'Wähl den Grund und tipp auf *Melden*.'],
      notes: ['Etwas Verbotenes: *Unangemessen oder illegal*. Mit deiner Adresse bekommst du unsere Entscheidung per Mail.', 'Eine Person aus einer Runde meldest du im Menü der Runde. Sie erfährt nicht, von wem es kommt.', 'Bist du in Gefahr, ruf die 110 oder die 112.'],
    },
    en: {
      title: 'Something’s wrong. Where do I report it?',
      short: 'Right on the page it’s about. It takes ten seconds and needs no account.',
      steps: ['Open the event, the Place or the invitation.', 'Tap the three dots at the top, then *Something wrong?*', 'Choose the reason and tap *Report*.'],
      notes: ['Something illegal: *Inappropriate or illegal*. Leave your address and we email you our decision.', 'You report a person from a round in the round’s menu. They don’t learn who it came from.', 'If you’re in danger, call 110 or 112.'],
    },
  },

  // ── Konto und Mitteilungen ────────────────────────────────────────────────────────────────────────────────────────
  {
    slug: 'notifications',
    topic: 'account',
    words: 'push benachrichtigung ausschalten einschalten kommt nicht turn off notification stumm wochenend-drop',
    app: '/notifications',
    de: {
      title: 'Wie schalte ich Mitteilungen an oder aus?',
      short: 'In der App unter „Konto“, „Mitteilungen“. Jede Art hat ihren eigenen Schalter.',
      notes: ['Kommt nichts an: Bist du angemeldet, ist die Art eingeschaltet, und erlaubt dein Handy Mitteilungen von mitda? Fehlt die Erlaubnis, steht dort *Am Handy erlauben*.', 'Der *Wochenend-Drop* ist aus, bis du ihn einschaltest. Er kommt donnerstags und bringt unsere Tipps fürs Wochenende.', 'Im Browser gibt es keine Mitteilungen. Hast du die App nicht, schicken wir das Wichtigste zu deinen Plänen per Mail. Abbestellen kannst du sie über den Link in der Mail oder unter „Konto“, „Mails“.'],
    },
    en: {
      title: 'How do I turn notifications on or off?',
      short: 'In the app under “Account”, “Notifications”. Each kind has its own switch.',
      notes: ['Nothing arrives: are you signed in, is the kind switched on, and does your phone allow notifications from mitda? If not, it says *Allow on your phone* there.', 'The *Weekend Drop* is off until you switch it on. It comes on Thursdays with our tips for the weekend.', 'There are no notifications in the browser. If you don’t have the app, we email you the essentials about your plans. You can unsubscribe through the link in the mail or under “Account”, “Mails”.'],
    },
  },
  {
    slug: 'recommendations',
    topic: 'account',
    words: 'interessen vorschläge weniger davon ausblenden interests tips hide algorithm für dich',
    app: '/for-you',
    de: {
      title: 'Wie bekomme ich bessere Vorschläge?',
      short: 'Sag mitda, was du magst und was nicht. Beides steht unter „Konto“, „Für dich“.',
      steps: ['Wähl unter *Konto*, *Für dich* deine Interessen.', 'Passt ein Vorschlag nicht, öffne ihn, tipp auf die drei Punkte und dann auf *Weniger davon*.'],
      notes: ['*Warum sehe ich das?* sagt dir, woher ein Tipp kommt. Halt ihn dafür gedrückt.', 'Liste, Karte und Suche bleiben immer vollständig. Es ändert sich nur, was ganz oben steht.', 'Zurücknehmen kannst du alles unter *Konto*, *Für dich*.', 'In unsere Tipps kann sich niemand einkaufen. Bezahltes ist als Anzeige markiert.'],
    },
    en: {
      title: 'How do I get better suggestions?',
      short: 'Tell mitda what you like and what you don’t. Both are under “Account”, “For you”.',
      steps: ['Choose your interests under *Account*, *For you*.', 'If a suggestion doesn’t fit, open it, tap the three dots and then *Less of this*.'],
      notes: ['*Why am I seeing this?* tells you where a tip comes from. Press and hold it.', 'List, map and search always stay complete. Only what’s at the top changes.', 'You can take everything back under *Account*, *For you*.', 'Nobody can buy a place in our tips. Paid content is marked as an ad.'],
    },
  },
  {
    slug: 'change-account',
    topic: 'account',
    words: 'name ändern email ändern bild profilbild sprache englisch change name picture language english abmelden sign out',
    app: '/account',
    de: {
      title: 'Wie ändere ich Name, Sprache oder Anmeldung?',
      short: 'Alles unter „Konto“. Den Namen änderst du, indem du ihn antippst.',
      notes: ['Sprache: *Konto*, *App*, *Sprache*. mitda gibt es auf Deutsch und Englisch. Auf der Website geht es auch ganz unten.', 'Apple oder Google dazunehmen: *Konto*, *Konto & Daten*, *Weitere Anmeldung hinzufügen*.', 'Die E-Mail-Adresse eines Kontos lässt sich nicht ändern.', 'Ein eigenes Bild gibt es nicht, deins ergibt sich aus dem Namen.', 'Abmelden: *Konto*, *Konto & Daten*, *Abmelden*.'],
    },
    en: {
      title: 'How do I change my name, language or sign-in?',
      short: 'All under “Account”. To change your name, tap it.',
      notes: ['Language: *Account*, *App*, *Language*. mitda comes in German and English. On the website you can also switch at the very bottom.', 'Add Apple or Google: *Account*, *Account & data*, *Add another sign-in*.', 'An account’s email address can’t be changed.', 'You can’t upload a picture, yours follows from your name.', 'Sign out: *Account*, *Account & data*, *Sign out*.'],
    },
  },
  {
    slug: 'my-data',
    topic: 'account',
    words: 'datenschutz dsgvo auskunft export gdpr privacy download daten herunterladen',
    app: '/my-data',
    site: '/legal/privacy',
    de: {
      title: 'Was weiß mitda über mich, und wie bekomme ich meine Daten?',
      short: 'Du bekommst alles, was an deinem Konto hängt, als Datei. Dafür musst du niemandem schreiben.',
      steps: ['Öffne *Konto*, *Konto & Daten*.', 'Tipp auf *Meine Daten* und dann auf *Datei holen*.'],
      notes: ['Wir verkaufen keine Daten, und fremde Tracker gibt es bei uns nicht. Unser Server steht in Deutschland.', 'Die anonyme Zählung schaltest du unter *Konto*, *App* aus.'],
    },
    en: {
      title: 'What does mitda know about me, and how do I get my data?',
      short: 'You get everything tied to your account as a file. You don’t have to write to anyone for it.',
      steps: ['Open *Account*, *Account & data*.', 'Tap *My data*, then *Get the file*.'],
      notes: ['We don’t sell data, and there are no third-party trackers. Our server is in Germany.', 'You can switch off the anonymous counting under *Account*, *App*.'],
    },
  },
  {
    slug: 'delete-account',
    topic: 'account',
    words: 'konto löschen kündigen account entfernen remove close daten löschen delete data',
    app: '/account-data',
    de: {
      title: 'Wie lösche ich mein Konto?',
      short: 'In der App oder im Browser, sofort und ohne Rückfrage per Mail. Es lässt sich nicht rückgängig machen.',
      steps: ['Melde dich an und öffne *Konto*, *Konto & Daten*.', 'Tipp ganz unten auf *Konto löschen*.', 'Bestätige es: in der App *Gedrückt halten zum Löschen*, im Browser *Endgültig löschen*.'],
      notes: [
        'Weg sind deine Anmeldungen, Stimmen, deine Crew, Runden, alles Gemerkte und wem du folgst.',
        'Pläne und Einladungen, die andere noch brauchen, bleiben ohne deinen Namen stehen, bis sie von selbst gelöscht werden. Eingelöste Deals bleiben gezählt, aber ohne Verbindung zu dir.',
        'Hast du als Letzte:r im Team eines Places die Rolle Inhaber:in, gib sie vorher weiter.',
        'Du kommst nicht mehr ins Konto? Schreib uns von der Adresse, mit der du dich angemeldet hast.',
      ],
    },
    en: {
      title: 'How do I delete my account?',
      short: 'In the app or in the browser, right away and without an email back and forth. It can’t be undone.',
      steps: ['Sign in and open *Account*, *Account & data*.', 'Tap *Delete account* at the very bottom.', 'Confirm it: *Hold to delete* in the app, *Delete for good* in the browser.'],
      notes: [
        'Gone are your sign-ins, votes, your crew, rounds, everything you saved and whom you follow.',
        'Plans and invitations others still need stay without your name until they’re deleted by themselves. Redeemed deals stay counted, but with no link to you.',
        'If you’re the last owner of a team in “My Place”, hand it over first.',
        'Can’t get into your account any more? Write to us from the address you signed in with.',
      ],
    },
  },

  // ── Für Places und Veranstalter ───────────────────────────────────────────────────────────────────────────────────
  {
    slug: 'list-your-place',
    topic: 'partners',
    words: 'eintragen registrieren bar café club claim register venue übernehmen inhaber zugang',
    site: '/for-places/start',
    de: {
      title: 'Wie kommt mein Place zu mitda?',
      short: 'Suchen Sie ihn auf mitda.de. Viele Places stehen schon da, dann übernehmen Sie nur den Eintrag.',
      steps: ['Tippen Sie den Namen Ihres Places ein und wählen Sie ihn aus. Fehlt er, tragen Sie ihn neu ein.', 'Beantworten Sie ein paar kurze Fragen und tippen Sie auf *Zugang anfordern*.', 'Wir prüfen, dass der Place zu Ihnen gehört, meist innerhalb von zwei Werktagen.', 'Sie bekommen einen Link per Mail und legen damit Ihr Konto an. Er gilt 14 Tage.'],
      notes: ['Steht dort „Wird schon gepflegt“, kümmert sich bereits jemand um den Eintrag. Schreiben Sie uns, wir klären das.', 'Sie veranstalten ohne eigenen Place? Dann fordern Sie Ihren Zugang unter „Für Veranstalter“ an.'],
    },
    en: {
      title: 'How do I get my Place on mitda?',
      short: 'Search for it on mitda.de. Many Places are already there, then you just take over the listing.',
      steps: ['Type in your Place’s name and pick it. If it’s missing, add it as new.', 'Answer a few short questions and tap *Request access*.', 'We check that the Place belongs to you, usually within two working days.', 'You get a link by email and create your account with it. It’s valid for 14 days.'],
      notes: ['If it says “Already looked after”, someone is taking care of the listing. Write to us and we’ll sort it out.', 'You put on events without a Place of your own? Request your access under “For organizers”.'],
    },
  },
  {
    slug: 'partner-costs',
    topic: 'partners',
    words: 'preis gebühr provision kosten abo fee price commission gründungspartner founding',
    site: '/legal/partners',
    de: {
      title: 'Was kostet mitda für Places und Veranstalter?',
      short: 'Zurzeit nichts. Später zahlen Places einen festen Betrag pro Gruppe, die wirklich da war, mit einem Deckel im Monat.',
      notes: ['Den Preis nennen wir zwei Monate vorher schriftlich. Ohne Ihr Ja kostet nichts etwas, dann pausieren nur Ihre Deals.', 'Der Eintrag, Events, Öffnungszeiten, Follower und Ihre Zahlen bleiben kostenlos.', 'Wer vor der Ankündigung dabei ist, ist Gründungspartner und zahlt danach für eine feste Zeit weniger.', 'Für Veranstalter bleibt mitda kostenlos.'],
    },
    en: {
      title: 'What does mitda cost for Places and organizers?',
      short: 'Nothing right now. Later, Places pay a fixed amount per group that was really there, with a monthly cap.',
      notes: ['We tell you the price in writing two months ahead. Nothing costs anything without your yes, only your deals pause.', 'The listing, events, opening hours, followers and your numbers stay free.', 'Whoever joins before the announcement is a founding partner and pays less for a fixed time.', 'For organizers mitda stays free.'],
    },
  },
  {
    slug: 'create-a-deal',
    topic: 'partners',
    words: 'gruppen-deal anlegen pausieren stoppen ändern aufs haus pause create offer angebot limit',
    app: '/manage',
    de: {
      title: 'Wie lege ich einen Deal an, und wie pausiere ich ihn?',
      short: 'In „Mein Place“ über das Plus. Pausieren geht jederzeit mit einem Schalter.',
      steps: ['Tipp auf das Plus und dann auf *Deal*. Unter *Schnellstart* gibt es fertige Vorlagen.', 'Sag, was die Gruppe bekommt und ab wie vielen Leuten. Mehrere Stufen sind möglich.', 'Leg fest, an welchen Abenden und zu welcher Zeit er gilt und wie oft es ihn höchstens gibt.', 'Sag, ob Alkohol dabei ist. Mit einer alkoholfreien Variante sehen ihn auch Jüngere.', 'Tipp auf *Veröffentlichen*.'],
      notes: ['Deine ersten 3 Einträge sehen wir kurz durch. Danach ist alles sofort online.', 'Pausieren: in *Heute* den Schalter *Aktiv* umlegen, auf Wunsch nur bis morgen.', 'Löschen geht, wenn der Deal pausiert ist.'],
    },
    en: {
      title: 'How do I create a deal, and how do I pause it?',
      short: 'In “My Place” with the plus. You can pause any time with one switch.',
      steps: ['Tap the plus, then *Deal*. *Quick start* has ready-made templates.', 'Say what the group gets and from how many people. Several tiers are possible.', 'Set which nights and hours it’s valid, and how often it’s available at most.', 'Say whether alcohol is involved. With an alcohol-free version younger guests see it too.', 'Tap *Publish*.'],
      notes: ['We take a quick look at your first 3 entries. After that everything is live at once.', 'Pause: flip the *Active* switch under *Today*, only until tomorrow if you like.', 'You can delete a deal once it’s paused.'],
    },
  },
  {
    slug: 'check-a-deal',
    topic: 'partners',
    words: 'personal kasse prüfen zeichen tier otter betrug fake staff verify sign scanner tresen',
    app: '/manage',
    de: {
      title: 'Wie prüft das Personal einen Deal?',
      short: 'Hinschauen reicht. Das Zeichen auf dem Handy des Gastes muss dasselbe sein wie das von heute in „Mein Place“.',
      steps: ['Der Gast aktiviert den Deal vor deinen Augen. Läuft er schon, zählt er, solange Zeichen und Code stimmen. Ein Bild zählt nicht.', 'Vergleich Farbe und Tier mit *Zeichen von heute* in *Heute*.', 'Schau, ob die Gruppe so groß ist, wie es dort steht.', 'Steht *Alkohol: Ausweis checken* da, lass dir den Ausweis zeigen.'],
      notes: ['Unsicher? Unter *Heute eingelöst* steht dieselbe Einlösung mit demselben Code. Er wechselt alle 30 Sekunden.', 'Das Zeichen wechselt jeden Tag um 6 Uhr morgens. Das ganze Team sieht es, auch *Personal*.', 'Scannen oder eintippen musst du nichts.', 'Stimmt eine Gruppe nicht? Tipp sie unter *Einlösungen* an, bis zu 7 Tage danach. Sie zählt dann nicht mehr mit, und wir sehen es uns an.'],
    },
    en: {
      title: 'How do the staff check a deal?',
      short: 'A look is enough. The sign on the guest’s phone has to be the same as today’s in “My Place”.',
      steps: ['The guest activates the deal in front of you. If it’s already running, it counts as long as sign and code match. A picture doesn’t.', 'Compare colour and animal with *Today’s sign* under *Today*.', 'Check that the group is as big as it says.', 'If it says *Alcohol: check ID*, ask to see an ID.'],
      notes: ['Not sure? *Redeemed today* shows the same redemption with the same code. It changes every 30 seconds.', 'The sign changes every day at 6 in the morning. The whole team sees it, *Staff* too.', 'There’s nothing to scan or type in.', 'Something wrong with a group? Tap it under *Redemptions*, up to 7 days later. It stops counting and we take a look.'],
    },
  },
  {
    slug: 'add-an-event',
    topic: 'partners',
    words: 'veranstaltung eintragen serie wöchentlich veröffentlichen planen series weekly schedule konzert',
    app: '/manage',
    de: {
      title: 'Wie trage ich ein Event ein?',
      short: 'In „Mein Place“ über das Plus. Titel, Beginn und Place reichen für den Anfang.',
      steps: ['Tipp auf das Plus und dann auf *Event*.', 'Trag Titel und *Beginn* ein. Bild, Beschreibung, Eintritt und Ticketlink machen mehr daraus.', 'Findet es woanders statt, wähl *Anderer Place*.', 'Läuft es regelmäßig, stell *Wiederholt sich* ein. Dann entstehen die Termine von selbst.', 'Veröffentliche es gleich, oder plan es mit *Später veröffentlichen*.'],
      notes: ['Deine ersten 3 Einträge sehen wir kurz durch. Danach ist alles sofort online.', 'Wer dir folgt, bekommt bei neuen Events eine Mitteilung.'],
    },
    en: {
      title: 'How do I add an event?',
      short: 'In “My Place” with the plus. Title, start and Place are enough to begin with.',
      steps: ['Tap the plus, then *Event*.', 'Enter title and *Start*. A picture, a description, the entry price and a ticket link make more of it.', 'If it’s somewhere else, choose *Another Place*.', 'If it’s regular, set *Repeats*. The dates then create themselves.', 'Publish it right away, or plan it with *Publish later*.'],
      notes: ['We take a quick look at your first 3 entries. After that everything is live at once.', 'People who follow you are notified about new events.'],
    },
  },
  {
    slug: 'cancel-an-event',
    topic: 'partners',
    words: 'absagen verschieben ausverkauft abendkasse fällt aus cancel postpone sold out move reschedule',
    app: '/manage',
    de: {
      title: 'Das Event fällt aus, verschiebt sich oder ist ausverkauft.',
      short: 'Öffne es in „Mein Place“ und änder es dort. Fällt es aus oder verschiebt es sich, sagen wir allen Bescheid, die es mit Konto eingeplant oder gemerkt haben.',
      notes: [
        'Fällt aus: *Absagen*, auf Wunsch mit Grund. Versehen? *Absage zurücknehmen*.',
        'Verschiebt sich: *Beginn* ändern und speichern.',
        'Ausverkauft: unter *Tickets* auf *Ausverkauft* oder *Nur Abendkasse* stellen.',
        'Ein Termin einer Serie: beim Termin *Fällt aus* wählen. Die anderen laufen weiter.',
        'Bescheid geben wir bei einer Absage, einem neuen Place oder wenn sich der Beginn um mindestens 30 Minuten verschiebt. Die Mitteilung geht etwa zehn Minuten nach der Änderung raus.',
      ],
    },
    en: {
      title: 'The event is cancelled, moved or sold out.',
      short: 'Open it in “My Place” and change it there. If it’s cancelled or moved, we tell everyone with an account who planned or saved it.',
      notes: [
        'Cancelled: *Cancel event*, with a reason if you like. A mistake? *Undo cancellation*.',
        'Moved: change *Start* and save.',
        'Sold out: set *Tickets* to *Sold out* or *Only at the door*.',
        'One date of a series: choose *Skip* on that date. The others go on.',
        'We tell people about a cancellation, a new Place or a start that moves by at least 30 minutes. The message goes out about ten minutes after the change.',
      ],
    },
  },
  {
    slug: 'opening-hours',
    topic: 'partners',
    words: 'heute zu geschlossen feiertag urlaub closed holiday öffnungszeiten ändern bild beschreibung profil picture',
    app: '/manage',
    de: {
      title: 'Wie ändere ich Öffnungszeiten, Bild oder Beschreibung?',
      short: 'In „Mein Place“ unter „Place“, „Dein Profil“. Für heute allein geht es schneller über „Heute“.',
      steps: ['Tipp in *Dein Profil* auf das, was du ändern willst, und speicher es.', 'Nur heute anders: in *Heute* auf *Öffnungszeiten heute* tippen und *Heute zu* oder *Andere Zeiten* wählen.', 'Feiertage und Urlaub trägst du unter *Besondere Tage* ein.', 'Nie zu, wie ein Park? Schalte bei den Öffnungszeiten *Durchgehend offen* ein. Ohne Event zu? Dann *Nur bei Events offen*.'],
      notes: ['Zeiten und Bilder sind sofort online. Name und Adresse sehen wir vorher durch.', 'Bei *Heute zu* schlägt mitda vor, die Events von heute abzusagen und die Deals bis morgen zu pausieren. Was bleiben soll, hakst du ab.', 'Bilder: JPG, PNG oder WebP, höchstens 5 MB.'],
    },
    en: {
      title: 'How do I change opening hours, picture or description?',
      short: 'In “My Place” under “Place”, “Your profile”. For today alone, “Today” is quicker.',
      steps: ['In *Your profile*, tap what you want to change and save it.', 'Different just today: tap *Opening hours today* under *Today* and choose *Closed today* or *Other times*.', 'Holidays and breaks go under *Special days*.', 'Never closed, like a park? Turn on *Open around the clock* in the opening hours. Closed without an event? Then *Only open for events*.'],
      notes: ['Hours and pictures are live at once. We check name and address first.', 'With *Closed today*, mitda suggests cancelling today’s events and pausing the deals until tomorrow. Untick whatever should stay.', 'Pictures: JPG, PNG or WebP, 5 MB at most.'],
    },
  },
  {
    slug: 'your-link',
    topic: 'partners',
    words: 'bio instagram linktree adresse url @ qr code schild aushang drucken print sign website farbe logo',
    app: '/manage',
    site: '/for-places',
    de: {
      title: 'Wie richte ich den Link für meine Bio ein?',
      short: 'In „Mein Place“ unter „Place“, „Dein Link“. Danach bist du unter mitda.de/@deinname zu finden.',
      steps: ['Wähl deinen *Namen im Link*: 3 bis 30 Zeichen, Buchstaben, Ziffern und Bindestriche.', 'Such dir Farbe, Logo und einen Satz aus.', 'Leg fest, was ganz oben steht: das nächste Event, dein Deal oder dein erster Link.', 'Füg eigene Links dazu, bis zu 12, und tipp auf *Speichern*.'],
      notes: ['Änderst du den Namen später, funktioniert der alte Link nicht mehr.', 'Für die Tür oder den Tisch gibt es daneben *Schild mit QR-Code* zum Ausdrucken.'],
    },
    en: {
      title: 'How do I set up the link for my bio?',
      short: 'In “My Place” under “Place”, “Your link”. After that people find you at mitda.de/@yourname.',
      steps: ['Choose your *Name in the link*: 3 to 30 characters, letters, digits and hyphens.', 'Pick a colour, a logo and a sentence.', 'Decide what’s on top: the next event, your deal or your first link.', 'Add your own links, up to 12, and tap *Save*.'],
      notes: ['If you change the name later, the old link stops working.', 'For the door or the table there’s also a *Sign with QR code* to print.'],
    },
  },
  {
    slug: 'team',
    topic: 'partners',
    words: 'mitarbeiter einladen rolle inhaber manager personal rechte invite role staff permissions entfernen',
    app: '/manage',
    de: {
      title: 'Wie hole ich mein Team dazu?',
      short: 'In „Mein Place“ unter „Place“, „Team“. Jede Person bekommt ihren eigenen Einladungslink.',
      steps: ['Tipp auf *Einladen* und wähl eine Rolle.', 'Tipp auf *Link erstellen* und schick ihn, oder zeig den QR-Code. Er gilt 7 Tage und für eine Person.'],
      notes: ['*Inhaber:in* darf alles, auch das Team ändern. *Manager:in* pflegt Place, Events und Deals. *Personal* sieht das Zeichen von heute und was eingelöst wurde.', 'Einladen, Rollen ändern und *Entfernen* können nur Inhaber:innen.'],
    },
    en: {
      title: 'How do I add my team?',
      short: 'In “My Place” under “Place”, “Team”. Every person gets their own invite link.',
      steps: ['Tap *Invite* and choose a role.', 'Tap *Create link* and send it, or show the QR code. It’s valid for 7 days and for one person.'],
      notes: ['An *Owner* can do everything, including changing the team. A *Manager* looks after Place, events and deals. *Staff* see today’s sign and what was redeemed.', 'Only owners can invite, change roles and *Remove*.'],
    },
  },
  {
    slug: 'leave-mitda',
    topic: 'partners',
    words: 'kündigen beenden löschen austragen cancel leave remove listing vertrag',
    site: '/legal/partners',
    de: {
      title: 'Wie beende ich die Zusammenarbeit?',
      short: 'Mit einer Nachricht an uns, jederzeit. Eine Laufzeit gibt es nicht.',
      steps: ['Schreiben Sie uns eine Mail oder in „Mein Place“ unter *Nachrichten*.', 'Wir nehmen Ihre Deals und Events heraus.'],
      notes: ['Ein sachlicher Eintrag Ihres Places kann stehen bleiben, ohne Ihre Bilder und Texte.', 'Brauchen Sie nur eine Pause? Deals lassen sich jederzeit einzeln pausieren.'],
    },
    en: {
      title: 'How do I end the partnership?',
      short: 'With a message to us, any time. There’s no minimum term.',
      steps: ['Send us an email or write to us in “My Place” under *Messages*.', 'We take out your deals and events.'],
      notes: ['A factual listing of your Place may stay, without your pictures and texts.', 'Just need a break? Every deal can be paused on its own, any time.'],
    },
  },
];

export const helpPath = (slug: string) => `/help/${slug}`;
export const isTopic = (slug: string): slug is HelpTopic => (HELP_TOPICS as readonly string[]).includes(slug);
export const articleOf = (slug: string) => HELP.find((a) => a.slug === slug);
export const inTopic = (topic: HelpTopic) => HELP.filter((a) => a.topic === topic);
/** A text without its marks, for search results and snippets. */
export const plain = (s: string) => s.replace(/\*/g, '');
