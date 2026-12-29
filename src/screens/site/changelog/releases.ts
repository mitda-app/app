// The changelog's data (/changelog, docs/tech/SITE.md "Changelog"). The newest version is first. Every version has an entry:
// scripts/version-check.mjs fails without one, and so does the end of a Claude Code turn (.claude/settings.json).
// Public the moment the web is deployed, so: what a person notices, in their words. A version nobody notices, one behind a
// switch that is off, or a closed security hole is `quiet`, and says nothing more here either.

export type Kind = 'new' | 'better' | 'fixed';
export type Reader = 'guests' | 'places';
export type Change = { kind: Kind; for: Reader; de: string; en: string };
export type Release = { version: string; /** YYYY-MM-DD */ date: string } & ({ quiet: true } | { de: string; en: string; changes: readonly Change[] });
export type Told = Exclude<Release, { quiet: true }>;

export const RELEASES: readonly Release[] = [
  {
    version: '1.140.0',
    date: '2026-12-29',
    de: 'Eine Sechs für die Startseite',
    en: 'A six for the start page',
    changes: [
      { kind: 'new', for: 'guests', de: 'Auf der Startseite will jetzt jemand am Freitagabend raus und landet erst mal auf dem Sofa. Scroll mal, wie es ausgeht.', en: 'On the start page, someone now wants to go out on a Friday night and ends up on a sofa first. Scroll to see how it turns out.' },
    ],
  },
  {
    version: '1.139.0',
    date: '2026-12-29',
    de: 'Hilfe, die man sofort versteht',
    en: 'Help you get at a glance',
    changes: [
      { kind: 'better', for: 'guests', de: 'Alle Hilfe-Artikel sind neu. Du siehst auf einen Blick, wie etwas abläuft und worauf du tippen musst.', en: 'All help articles are new. You see at a glance how something works and what to tap.' },
      { kind: 'new', for: 'guests', de: 'Geht ein Deal oder die Anmeldung nicht, suchst du den Satz auf deinem Bildschirm und liest gleich daneben, was hilft.', en: 'If a deal or signing in doesn’t work, find the line on your screen and read what helps right next to it.' },
      { kind: 'better', for: 'places', de: 'In der Hilfe für Places siehst du jetzt, wer im Team was darf, was kostenlos bleibt und wie du einen Deal prüfst.', en: 'Help for Places now shows who in the team can do what, what stays free and how to check a deal.' },
    ],
  },
  {
    version: '1.138.0',
    date: '2026-12-29',
    de: 'Mein Place, ganz einfach',
    en: 'My Place, made simple',
    changes: [
      { kind: 'new', for: 'places', de: '„Heute“ fragt dich jetzt einfach, was du machen willst: Event eintragen, Deal anbieten, ein Handy prüfen oder heute anders öffnen.', en: '“Today” now simply asks what you want to do: add an event, offer a deal, check a phone or open at different hours today.' },
      { kind: 'new', for: 'places', de: 'Ein neues Event sind nur noch drei Fragen, ein Deal ist ein Satz zum Antippen.', en: 'A new event is just three questions, and a deal is a sentence you tap together.' },
      { kind: 'new', for: 'places', de: 'Die neue Seite „Bar“ zeigt deinem Team groß, wie ein echter Deal heute aussieht. Mit „Echt oder nicht?“ könnt ihr es kurz üben.', en: 'The new “Bar” page shows your team in big what a real deal looks like today. “Real or not?” lets you practise it quickly.' },
      { kind: 'new', for: 'places', de: 'Ist ein Abend noch frei, schlagen wir vor, was zuletzt gut lief. Ein Tipp, und es steht.', en: 'If an evening is still free, we suggest what you had on last time. One tap and it’s set.' },
      { kind: 'new', for: 'places', de: 'Höchstens zweimal pro Woche schicken wir dir einen Tipp aufs Handy, zum Beispiel wenn ein Abend noch frei ist. Abschalten kannst du das unter „Mitteilungen“.', en: 'Twice a week at most, we send a tip to your phone, for example when an evening is still free. You can turn that off under “Notifications”.' },
      { kind: 'new', for: 'places', de: 'Unter „Hilfe“ zeigen wir dir, wo du tippen musst, und du erreichst uns per Nachricht oder Mail.', en: 'Under “Help” we show you where to tap, and you can reach us by message or email.' },
      { kind: 'new', for: 'places', de: 'Liest du lieber groß? Schalt in Mein Place die größere Schrift ein.', en: 'Prefer it bigger? Turn on larger text in My Place.' },
      { kind: 'better', for: 'places', de: 'Am Computer hat Mein Place jetzt eine Leiste an der Seite. Deine Deals findest du unter „Programm“.', en: 'On a computer, My Place now has a sidebar. You’ll find your deals under “Programme”.' },
    ],
  },
  {
    version: '1.137.5',
    date: '2026-12-29',
    de: 'Punkt für Punkt',
    en: 'Point by point',
    changes: [
      { kind: 'better', for: 'guests', de: 'Auf dieser Seite hat jetzt jede Änderung ihren eigenen Punkt.', en: 'On this page, every change now has a bullet point of its own.' },
    ],
  },
  {
    version: '1.137.4',
    date: '2026-12-29',
    de: 'Warten sieht besser aus',
    en: 'Waiting looks better',
    changes: [
      { kind: 'better', for: 'guests', de: 'Solange etwas lädt, siehst du jetzt schon, was gleich kommt. Auch Fotos, die Karte und Buttons zeigen dir, dass sich etwas tut.', en: 'While something loads, you can already see what’s coming. Photos, the map and buttons now show you that something is happening too.' },
      { kind: 'better', for: 'places', de: 'In Mein Place siehst du beim Laden und Suchen jetzt gleich, wo die Einträge erscheinen.', en: 'In My Place, loading and searching now show you right away where the entries will appear.' },
    ],
  },
  {
    version: '1.137.3',
    date: '2026-12-29',
    de: 'Klare Worte, wenn etwas hakt',
    en: 'Straight answers when something breaks',
    changes: [
      { kind: 'better', for: 'guests', de: 'Lädt etwas nicht, sagt mitda dir jetzt, ob es an deiner Verbindung liegt oder an uns.', en: 'If something won’t load, mitda now tells you whether it’s your connection or us.' },
    ],
  },
  {
    version: '1.137.2',
    date: '2026-12-29',
    de: 'Schneller und sparsamer',
    en: 'Faster and leaner',
    changes: [
      { kind: 'better', for: 'guests', de: 'Im Browser lädt mitda deutlich weniger und ist schneller da.', en: 'In the browser, mitda loads a lot less and is there sooner.' },
      { kind: 'better', for: 'guests', de: 'Mitteilungen in der App löschen wir jetzt nach 90 Tagen.', en: 'We now delete in-app notifications after 90 days.' },
      { kind: 'fixed', for: 'guests', de: 'Im Dunkelmodus blitzt im Browser nichts mehr hell auf.', en: 'In dark mode, nothing flashes white in the browser any more.' },
      { kind: 'better', for: 'places', de: 'Schreiben wir euch, kommt die Nachricht jetzt auch per E-Mail, wenn ihr euch mit Apple oder Google anmeldet.', en: 'When we write to you, you now also get it by mail if you sign in with Apple or Google.' },
      { kind: 'fixed', for: 'places', de: 'Tippst du im Event-Formular auf ein früheres Event, fragt mitda erst nach, bevor dein Text ersetzt wird.', en: 'If you tap an earlier event in the event form, mitda asks before replacing what you typed.' },
    ],
  },
  {
    version: '1.137.1',
    date: '2026-12-29',
    de: 'Aufgeräumt',
    en: 'Tidied up',
    changes: [
      { kind: 'fixed', for: 'guests', de: '„Gleich los“, „Läuft gerade“ und die Öffnungszeiten stimmen jetzt auch, wenn du eine Seite länger offen lässt.', en: '“Starting soon”, “On now” and opening hours now stay right when you leave a page open for a while.' },
      { kind: 'fixed', for: 'guests', de: 'Klappt auf einer Einladung oder in deiner Crew etwas nicht, sagt mitda dir jetzt, warum.', en: 'If something doesn’t work on an invitation or in your crew, mitda now tells you why.' },
      { kind: 'fixed', for: 'guests', de: 'Folgst du einem Place schon und meldest dich erst danach an, folgst du ihm weiter.', en: 'If you already follow a Place and only sign in afterwards, you keep following it.' },
      { kind: 'fixed', for: 'guests', de: 'Auf der Karte im Browser ist der ausgewählte Place auch im Dunkelmodus gut zu sehen.', en: 'On the map in the browser, the Place you picked is easy to see in dark mode too.' },
      { kind: 'fixed', for: 'places', de: 'Links in Nachrichten öffnen richtig, auch wenn ein Punkt oder Komma dahinter steht.', en: 'Links in messages open correctly, even with a full stop or comma right after them.' },
    ],
  },
  { version: '1.137.0', date: '2026-12-29', quiet: true },
  {
    version: '1.136.0',
    date: '2026-12-29',
    de: 'Wer etwas vorhat, erfährt es, wenn es ausfällt',
    en: 'If you have plans, you hear when they’re off',
    changes: [
      { kind: 'better', for: 'guests', de: 'Löscht ein Place ein Event, das du mit Konto eingeplant oder gemerkt hast, bekommst du jetzt eine Absage. Genauso, wenn jemand sein Konto löscht und deshalb eure Runde ausfällt.', en: 'If a Place deletes an event you planned or saved with an account, you’re now told that it’s off. The same goes for a round whose host deletes their account.' },
      { kind: 'better', for: 'guests', de: 'Neuer Treffpunkt, Absage oder „Wo seid ihr?“: Das meldet sich auf dem iPhone jetzt mit Ton.', en: 'A new meeting point, a cancellation or “where are you?” now makes a sound on iPhones.' },
      { kind: 'better', for: 'guests', de: 'Wer mitda nur im Browser nutzt, bekommt eine Mail, wenn eine Runde oder Einladung ausfällt oder sich ändert.', en: 'If you only use mitda in the browser, you get a mail when a round or invitation is off or changes.' },
      { kind: 'new', for: 'guests', de: 'Ist an einem Tag nichts los, sagt Entdecken dir, wann das Nächste kommt.', en: 'When nothing is on, Discover tells you when the next thing is.' },
      { kind: 'better', for: 'guests', de: 'Nachts stehen Parks und alles, was erst morgens aufmacht, nicht mehr oben.', en: 'At night, parks and places that only open in the morning are no longer at the top.' },
      { kind: 'fixed', for: 'guests', de: 'Ein gesicherter Deal hält seine 15 Minuten, auch wenn der Place ihn gerade pausiert.', en: 'A secured deal keeps its 15 minutes, even if the Place pauses it meanwhile.' },
      { kind: 'fixed', for: 'guests', de: 'Gibt dein iPhone nur den ungefähren Standort frei, sagt mitda dir das.', en: 'If your iPhone only shares an approximate location, mitda tells you so.' },
      { kind: 'fixed', for: 'guests', de: 'Der ausgewählte Tag bleibt, auch wenn du die App am nächsten Tag wieder öffnest.', en: 'The day you picked stays, even when you open the app again the next day.' },
      { kind: 'fixed', for: 'guests', de: 'Liegt der Tag, den du auswählst, sechs Tage oder mehr voraus, steht das Datum dabei.', en: 'If the day you pick is six or more days ahead, the date is shown too.' },
      { kind: 'fixed', for: 'guests', de: 'Nach dem Abmelden vergisst das Handy Alter, Zuhause und Pläne. Mit deinem Konto sind die Pläne wieder da.', en: 'After you sign out, the phone forgets your age, home and plans. Your plans are back with your account.' },
      { kind: 'better', for: 'places', de: 'Klingt ein Deal nach Alkohol, obwohl „Kein Alkohol“ angegeben ist, fragt mitda vor dem Speichern nach.', en: 'If a deal sounds like alcohol but says “No alcohol”, mitda asks before saving.' },
      { kind: 'better', for: 'places', de: 'Im Deal steht jetzt, wie lange er nach dem Einlösen für einen Gast Pause hat.', en: 'The deal now says how long it pauses for a guest after redeeming.' },
    ],
  },
  {
    version: '1.135.1',
    date: '2026-12-28',
    de: 'Unsere Schrift, auch auf dem Startbildschirm',
    en: 'Our typeface, on your home screen too',
    changes: [
      { kind: 'better', for: 'guests', de: 'Auf Android haben jetzt auch die Widgets, die Auswahl von Datum und Uhrzeit und die kurzen Meldungen unten unsere Schrift.', en: 'On Android, the widgets, the date and time pickers and the short messages at the bottom now use our typeface too.' },
    ],
  },
  { version: '1.135.0', date: '2026-12-28', quiet: true },
  {
    version: '1.134.0',
    date: '2026-12-28',
    de: 'Eine Schrift, die besser zu uns passt',
    en: 'A typeface that suits us better',
    changes: [
      { kind: 'better', for: 'guests', de: 'Auf Android und im Browser haben alle Texte jetzt unsere eigene Schrift. Sie ist etwas größer und kräftiger.', en: 'On Android and in the browser, all text now uses our own typeface. It’s a little larger and stronger.' },
    ],
  },
  {
    version: '1.133.1',
    date: '2026-12-28',
    de: 'Überschriften, die man sieht',
    en: 'Headings you can see',
    changes: [
      { kind: 'better', for: 'guests', de: 'Überschriften wie „Wie komm ich heim?“ sind auf Android und im Browser jetzt fett.', en: 'Headings like “How do I get home?” are now bold on Android and in the browser.' },
    ],
  },
  { version: '1.133.0', date: '2026-12-27', quiet: true },
  { version: '1.132.0', date: '2026-12-27', quiet: true },
  { version: '1.131.0', date: '2026-12-27', quiet: true },
  { version: '1.130.0', date: '2026-12-27', quiet: true },
  {
    version: '1.129.0',
    date: '2026-12-27',
    de: 'Was ist los? Jetzt auch im Browser',
    en: 'What’s on? Now in the browser too',
    changes: [
      { kind: 'new', for: 'guests', de: 'Neue Seiten auf mitda.de zeigen, was heute, am Wochenende und im Kino geht, was nichts kostet und welche Places noch offen haben.', en: 'New pages on mitda.de show what’s on today, at the weekend and at the cinema, what’s free and which places are still open.' },
      { kind: 'new', for: 'guests', de: 'Ist in deiner Stadt wenig los, steht dort, was als Nächstes kommt und was in der Nähe geht.', en: 'When your town is quiet, its page shows what comes next and what’s on nearby.' },
    ],
  },
  {
    version: '1.128.0',
    date: '2026-12-27',
    de: 'Zahlen, auf die ein Place sich verlassen kann',
    en: 'Numbers a Place can rely on',
    changes: [
      { kind: 'new', for: 'places', de: 'War eine Gruppe gar nicht da, waren es weniger oder steht sie doppelt in der Liste? Tipp sie unter „Einlösungen“ an, bis zu 7 Tage danach. Sie zählt sofort nicht mehr mit, und wir sehen es uns an.', en: 'A group that wasn’t there, was smaller or is listed twice? Tap it under “Redemptions”, up to 7 days later. It stops counting right away and we take a look.' },
      { kind: 'new', for: 'places', de: 'Am 10. steht der Vormonat fest. Danach ändern sich seine Zahlen nicht mehr.', en: 'On the 10th the month before is final. Its numbers no longer change after that.' },
      { kind: 'fixed', for: 'places', de: 'Löschst du einen Deal, bleiben die Gruppen, die damit da waren, in deinen Zahlen.', en: 'If you delete a deal, the groups that came with it stay in your numbers.' },
    ],
  },
  {
    version: '1.127.3',
    date: '2026-12-27',
    de: 'Links im Browser sind sofort da',
    en: 'Links open right away in the browser',
    changes: [
      { kind: 'better', for: 'guests', de: 'Schickt dir jemand ein Event, einen Place oder einen Film, steht im Browser gleich alles da, statt erst zu laden.', en: 'When someone sends you an event, a place or a film, the page is there at once in the browser instead of loading first.' },
    ],
  },
  {
    version: '1.127.2',
    date: '2026-12-27',
    de: 'Was KI bei uns allein darf',
    en: 'What AI may do on its own here',
    changes: [
      { kind: 'fixed', for: 'guests', de: '„KI bei mitda“ hat zu wenig genannt. Jetzt steht dort auch, welche Angaben, Beschreibungen und Fotos live gehen, ohne dass jemand von uns vorher draufschaut.', en: '“AI at mitda” left things out. It now also says which details, descriptions and photos go live without one of us looking first.' },
    ],
  },
  { version: '1.127.1', date: '2026-12-27', quiet: true },
  {
    version: '1.127.0',
    date: '2026-12-27',
    de: 'Dein Abend, auch ohne Netz',
    en: 'Your night, even without reception',
    changes: [
      { kind: 'new', for: 'guests', de: 'Kein Empfang in der Kellerbar? Unter Pläne siehst du trotzdem, was als Nächstes ansteht, deinen gesicherten Deal und die letzte Verbindung nach Hause. Dabei steht, von wann das ist.', en: 'No reception in the basement bar? Plans still shows what’s next, the deal you claimed and your last ride home, and says how old that is.' },
      { kind: 'fixed', for: 'guests', de: 'Seiten von Events, Places und Runden sagen jetzt, wenn die Verbindung fehlt, statt endlos zu laden.', en: 'Event, Place and round pages now say when there’s no connection instead of loading forever.' },
    ],
  },
  { version: '1.126.0', date: '2026-12-27', quiet: true },
  { version: '1.125.1', date: '2026-12-27', quiet: true },
  {
    version: '1.125.0',
    date: '2026-12-27',
    de: 'Ein Papierkorb für Gelöschtes',
    en: 'A bin for what you delete',
    changes: [
      { kind: 'new', for: 'places', de: 'Was du in Mein Place löschst, landet 30 Tage im Papierkorb. Bis dahin holst du es mit einem Tipp zurück, genau wie es war.', en: 'What you delete in Mein Place stays in the bin for 30 days. Until then one tap brings it back, just as it was.' },
      { kind: 'new', for: 'places', de: 'Auch veröffentlichte Events und ganze Serien kannst du jetzt löschen.', en: 'You can now delete published events and whole series too.' },
      { kind: 'new', for: 'places', de: 'Bearbeiten, absagen, „Heute zu“ und pausieren geht jetzt direkt in der App, auf der Seite deines Place und deiner Events.', en: 'Edit, cancel, "closed today" and pause right in the app, on the page of your Place and your events.' },
    ],
  },
  { version: '1.124.1', date: '2026-12-27', quiet: true },
  {
    version: '1.124.0',
    date: '2026-12-27',
    de: 'Auch die Orte rundum',
    en: 'The towns around too',
    changes: [
      { kind: 'better', for: 'guests', de: 'Wir suchen jetzt auch in den Orten rund um die Stadt nach Bars, Cafés, Kinos und mehr. Nach und nach kommen sie dazu.', en: 'We now also look for bars, cafés, cinemas and more in the towns around the city. They are added bit by bit.' },
    ],
  },
  { version: '1.123.2', date: '2026-12-27', quiet: true },
  { version: '1.123.1', date: '2026-12-27', quiet: true },
  { version: '1.123.0', date: '2026-12-27', quiet: true },
  {
    version: '1.122.0',
    date: '2026-12-26',
    de: 'Café und Bar zugleich',
    en: 'Café and bar in one',
    changes: [
      { kind: 'better', for: 'guests', de: 'Mehr Places stehen in jeder Kategorie, die passt: Ein Café, das abends Bar ist, findest du unter beidem.', en: 'More places are listed in every category that fits: a café that turns into a bar at night shows up under both.' },
      { kind: 'better', for: 'places', de: '„Von deiner Website ausfüllen“ schlägt jetzt mehrere Kategorien vor und erkennt öfter, was sonst gut zu wissen ist.', en: 'Filling in your page from your website now suggests several categories and more often finds what is good to know.' },
    ],
  },
  {
    version: '1.121.0',
    date: '2026-12-26',
    de: 'Mehr ist schon ausgefüllt',
    en: 'More filled in for you',
    changes: [
      { kind: 'better', for: 'places', de: '„Von deiner Website ausfüllen“ findet jetzt auch Preisniveau, drinnen oder draußen, Alter, Telefon, Reservierungs-Link, Awareness und was sonst gut zu wissen ist.', en: 'Filling in your page from your website now also finds price level, indoors or outdoors, age, phone, booking link, awareness and other things that are good to know.' },
      { kind: 'new', for: 'places', de: 'Bei dir gibt es nichts zu bezahlen, wie im Park? Dann wähl beim Preisniveau „Keins“.', en: 'Nothing to pay at your place, like in a park? Pick “None” as the price level.' },
      { kind: 'better', for: 'guests', de: 'Bei mehr Places stimmen Preisniveau und drinnen oder draußen. Parks passen bei „Überrasch mich“ jetzt zu jedem Budget.', en: 'Price level and indoors or outdoors are right for more places. In “Surprise me”, parks now fit any budget.' },
    ],
  },
  {
    version: '1.120.0',
    date: '2026-12-26',
    de: 'Der Park hat immer offen',
    en: 'The park is always open',
    changes: [
      { kind: 'new', for: 'places', de: 'Dein Place macht nie zu? Schalte bei den Öffnungszeiten „Durchgehend offen“ ein, statt sieben Tage einzeln auszufüllen.', en: 'Your place never closes? Turn on “Open around the clock” in the opening hours instead of filling in seven days.' },
      { kind: 'better', for: 'guests', de: 'Places, die nie zumachen, stehen auch an Feiertagen als offen da.', en: 'Places that never close now show as open on public holidays too.' },
    ],
  },
  { version: '1.119.3', date: '2026-12-26', quiet: true },
  { version: '1.119.2', date: '2026-12-26', quiet: true },
  { version: '1.119.1', date: '2026-12-26', quiet: true },
  {
    version: '1.119.0',
    date: '2026-12-26',
    de: 'Mails, die ankommen',
    en: 'Mails that arrive',
    changes: [
      { kind: 'new', for: 'guests', de: 'Kommt dein Anmeldecode nicht an, sagen wir dir sofort, woran es liegt.', en: 'If your sign-in code doesn’t arrive, we tell you right away why.' },
      { kind: 'new', for: 'guests', de: 'Vertippt? Aus „gmial.com“ machen wir auf Wunsch „gmail.com“.', en: 'A typo? If you like, we turn “gmial.com” into “gmail.com”.' },
      { kind: 'new', for: 'guests', de: 'Mails zu deinen Plänen und Runden bestellst du jetzt mit einem Klick ab, direkt aus der Mail oder in deinem Konto.', en: 'You can now unsubscribe from mails about your plans and rounds with one click, straight from the mail or in your account.' },
      { kind: 'new', for: 'places', de: 'Auch die Mails, was sich bei deinem Place tut, kannst du abbestellen. Entscheidungen von uns bekommst du immer.', en: 'You can also unsubscribe from mails about what goes on at your place. You always get our decisions.' },
    ],
  },
  { version: '1.118.0', date: '2026-12-26', quiet: true },
  { version: '1.117.0', date: '2026-12-26', quiet: true },
  {
    version: '1.116.0',
    date: '2026-12-25',
    de: 'Deutsch oder English?',
    en: 'English or Deutsch?',
    changes: [
      { kind: 'new', for: 'guests', de: 'Ist dein Gerät auf Englisch, fragen wir dich beim ersten Besuch, in welcher Sprache du mitda willst.', en: 'If your device is set to English, we ask on your first visit which language you want mitda in.' },
      { kind: 'new', for: 'guests', de: 'Ganz unten auf der Website wechselst du mit einem Klick zwischen Deutsch und Englisch.', en: 'At the bottom of the website, one click switches between German and English.' },
      { kind: 'fixed', for: 'guests', de: 'Führt ein Link ins Leere, liegt der Knopf auf dem Handy nicht mehr unter dem Seitenende.', en: 'When a link leads nowhere, the button is no longer covered by the end of the page on a phone.' },
    ],
  },
  { version: '1.115.0', date: '2026-12-25', quiet: true },
  { version: '1.114.0', date: '2026-12-25', quiet: true },
  {
    version: '1.113.0',
    date: '2026-12-25',
    de: 'Nur bei Events offen',
    en: 'Only open for events',
    changes: [
      { kind: 'new', for: 'guests', de: 'Manche Places machen nur für Events auf. Das steht jetzt dran, statt „Zeiten unbekannt“.', en: 'Some places only open for events. They now say so, instead of “Hours unknown”.' },
      { kind: 'new', for: 'places', de: 'Keine festen Öffnungszeiten? Schalte in deinem Profil „Nur bei Events offen“ ein, dann fehlt dort auch nichts mehr.', en: 'No regular opening hours? Turn on “Only open for events” in your profile, and nothing is missing there any more.' },
    ],
  },
  {
    version: '1.112.0',
    date: '2026-12-25',
    de: 'Unser Logo, richtig benutzt',
    en: 'Our logo, used right',
    changes: [
      { kind: 'new', for: 'places', de: 'Auf der Presseseite steht jetzt, wie Logo, Farben und Name aussehen sollen, mit Beispielen für richtig und falsch.', en: 'The press page now shows how our logo, colours and name should look, with examples of right and wrong.' },
      { kind: 'new', for: 'places', de: 'Partner-Places dürfen das Logo auf Karte, Website und in Storys zeigen und „Bist du mitda?“ auf ihre Tafel schreiben, ohne zu fragen.', en: 'Partner Places may show the logo on their menu, website and stories, and write “Bist du mitda?” on their board, without asking.' },
      { kind: 'new', for: 'places', de: 'Das Logo gibt es auch in Schwarz und in Weiß, für den Druck in einer Farbe.', en: 'The logo also comes in black and in white, for one-colour print.' },
    ],
  },
  {
    version: '1.111.0',
    date: '2026-12-25',
    de: 'Mehr zum Hingehen',
    en: 'More places to go',
    changes: [
      { kind: 'better', for: 'guests', de: 'Wir suchen jetzt auch gezielt nach Parks, Museen, Imbissen und Shisha-Bars.', en: 'We now also look for parks, museums, snack bars and shisha bars.' },
      { kind: 'better', for: 'guests', de: 'Mehr Places zeigen ihre Öffnungszeiten.', en: 'More places show their opening hours.' },
    ],
  },
  { version: '1.110.3', date: '2026-12-25', quiet: true },
  { version: '1.110.2', date: '2026-12-25', quiet: true },
  { version: '1.110.1', date: '2026-12-25', quiet: true },
  {
    version: '1.110.0',
    date: '2026-12-25',
    de: 'Zum Nachlesen',
    en: 'All written down',
    changes: [{ kind: 'new', for: 'guests', de: 'Diese Seite: was sich bei mitda ändert, Version für Version. In der App führt die Versionsnummer unten in Konto hierher.', en: 'This page: what changes in mitda, version by version. In the app, the version number at the bottom of Account leads here.' }],
  },
  { version: '1.109.0', date: '2026-12-25', quiet: true },
  {
    version: '1.108.0',
    date: '2026-12-25',
    de: 'Crew nur mit Ja',
    en: 'Crew needs a yes',
    changes: [
      { kind: 'better', for: 'guests', de: 'Zusammen abstimmen macht niemanden mehr von selbst zur Crew. Ihr seid es erst, wenn beide Ja sagen.', en: 'Voting together no longer makes anyone crew by itself. You are crew once both say yes.' },
      { kind: 'new', for: 'guests', de: 'Unter „Mitgestimmt“ stehen die Leute aus deinen Abstimmungen. Wen du dabeihaben willst, den fragst du mit einem Tipp.', en: 'People from your votes are listed in your crew page. One tap asks the ones you want in.' },
    ],
  },
  {
    version: '1.103.0',
    date: '2026-12-24',
    de: 'Hilfe mit Suche',
    en: 'Help you can search',
    changes: [{ kind: 'new', for: 'guests', de: 'Antworten zu Abstimmungen, Deals, Heimweg und Konto, im Web und in der App. Du kannst ganze Fragen eintippen.', en: 'Answers about votes, deals, the way home and your account, on the web and in the app. You can type whole questions.' }],
  },
  {
    version: '1.102.0',
    date: '2026-12-24',
    de: 'Wenn der Abend anders läuft',
    en: 'When the night goes differently',
    changes: [
      { kind: 'new', for: 'places', de: 'Heute doch zu oder länger offen: in Mein Place nur für diesen Tag ändern, die Wochenzeiten bleiben.', en: 'Closed after all, or open longer: change just today in My Place, the weekly hours stay.' },
      { kind: 'new', for: 'places', de: 'Events zeigen „Abendkasse“, „Ausverkauft“ oder „Voll“, sobald es angetippt ist.', en: 'Events show “at the door”, “Sold out” or “Full” as soon as it is tapped.' },
      { kind: 'new', for: 'places', de: 'Events jetzt schreiben und später von selbst live gehen lassen.', en: 'Write events now and let them go live by themselves later.' },
    ],
  },
  {
    version: '1.99.0',
    date: '2026-12-23',
    de: 'Das Kleingedruckte, kurz gesagt',
    en: 'The small print, in short',
    changes: [{ kind: 'better', for: 'guests', de: 'Über den Rechtstexten steht eine kurze Zusammenfassung, darunter jede frühere Fassung.', en: 'The legal texts start with a short summary and list every earlier version.' }],
  },
  {
    version: '1.91.0',
    date: '2026-12-21',
    de: 'Events ohne eigenen Place',
    en: 'Events without a Place of your own',
    changes: [{ kind: 'new', for: 'places', de: 'Wer Events veranstaltet, trägt sie kostenlos ein, auch in einem Place, der jemand anderem gehört.', en: 'Organizers add their events free of charge, also at a Place that belongs to someone else.' }],
  },
  {
    version: '1.88.0',
    date: '2026-12-21',
    de: 'Genauer sortiert',
    en: 'Sorted more finely',
    changes: [{ kind: 'better', for: 'guests', de: 'Kneipe, Imbiss, Theater, Museum oder Workshop haben jetzt eigene Kategorien. Beim Filtern reichen acht Gruppen.', en: 'Pubs, snack bars, theatre, museums and workshops have categories of their own. For filtering, eight groups are enough.' }],
  },
  {
    version: '1.79.0',
    date: '2026-12-21',
    de: 'Ein Event, alle Termine',
    en: 'One event, all its dates',
    changes: [{ kind: 'better', for: 'guests', de: 'Läuft etwas an mehreren Tagen, steht es nur noch einmal in der Liste. Die weiteren Termine stehen gleich darunter.', en: 'Something on several days is in the list just once, with its other dates right below.' }],
  },
  {
    version: '1.78.0',
    date: '2026-12-20',
    de: 'Das Kinoprogramm',
    en: 'What’s on at the cinema',
    changes: [{ kind: 'new', for: 'guests', de: 'Welche Filme laufen, wann und in welcher Fassung. Über die Uhrzeit stimmt ihr per Link ab.', en: 'Which films are on, when and in which version. You vote on the time by link.' }],
  },
  {
    version: '1.60.0',
    date: '2026-12-17',
    de: 'Platz auf dem großen Bildschirm',
    en: 'Room on the big screen',
    changes: [{ kind: 'better', for: 'guests', de: 'Am Computer stehen Liste und Details nebeneinander.', en: 'On a computer, the list and the details stand side by side.' }],
  },
  {
    version: '1.53.0',
    date: '2026-12-15',
    de: 'Ein Link für die Bio',
    en: 'One link for the bio',
    changes: [{ kind: 'new', for: 'places', de: 'Jeder Place hat eine eigene Seite unter mitda.de/@name: Programm, Deal, eigene Links und der Weg hin, in der eigenen Farbe.', en: 'Every Place has a page of its own at mitda.de/@name: programme, deal, own links and the way there, in its own colour.' }],
  },
  {
    version: '1.51.0',
    date: '2026-12-14',
    de: 'Selbst einladen',
    en: 'Invite people yourself',
    changes: [{ kind: 'new', for: 'guests', de: 'Geburtstag, Kochabend, Fußball im Park: anlegen, Link schicken, fertig. Deine Adresse sieht nur, wer zugesagt hat.', en: 'A birthday, a cooking night, football in the park: set it up, send the link, done. Only people who said yes see your address.' }],
  },
  {
    version: '1.48.0',
    date: '2026-12-13',
    de: 'Listen von der Redaktion',
    en: 'Lists from the editors',
    changes: [{ kind: 'new', for: 'guests', de: 'Von Hand zusammengestellte Listen, jede mit Namen, wer sie geschrieben hat.', en: 'Lists put together by hand, each with the name of who wrote it.' }],
  },
  {
    version: '1.45.0',
    date: '2026-12-07',
    de: 'Entdecken, neu geordnet',
    en: 'Discover, rearranged',
    changes: [
      { kind: 'new', for: 'guests', de: 'Reihen für Gruppen-Deals und alles, was heute nichts kostet.', en: 'Rows for group deals and for everything that is free today.' },
      { kind: 'new', for: 'guests', de: '„Überrasch mich“ baut einen ganzen Abend, und mit „Das machen wir“ fragst du gleich deine Leute.', en: '“Surprise me” builds a whole evening, and “Let’s do this” asks your people right away.' },
      { kind: 'better', for: 'guests', de: 'Ein Tipp auf die Karte zeigt erst eine Vorschau, bevor du den Place öffnest.', en: 'A tap on the map shows a preview before you open the Place.' },
    ],
  },
];

/** What /changelog shows, for everyone or for one kind of reader: a version with nothing for them is left out. */
export function toldTo(reader: Reader | 'all'): Told[] {
  return RELEASES.filter((r): r is Told => !('quiet' in r))
    .map((r) => ({ ...r, changes: r.changes.filter((c) => reader === 'all' || c.for === reader) }))
    .filter((r) => r.changes.length > 0);
}

/** The versions of one day together, newest first as they come. */
export const byDay = (releases: readonly Told[]) => [...new Set(releases.map((r) => r.date))].map((date) => releases.filter((r) => r.date === date));
