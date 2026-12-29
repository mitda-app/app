// Owner: the venue guide (/manage/[org]/guide, "So funktioniert mitda"). German first; never edit de.ts / en.ts.
// Every sentence states what the code does (docs/tech/MANAGE.md, AGE.md): change the copy with the behaviour.
export const de = {
  title: 'So funktioniert mitda',
  intro: {
    eyebrow: 'Für deinen Place',
    title: 'Kurz erklärt.',
    body: 'mitda zeigt Leuten, was heute los ist, und bringt sie als Gruppe zu dir. Hier steht, wie sie dich finden, was du posten kannst und wie ein Deal bei dir vor Ort abläuft.',
  },
  found: {
    title: 'So finden dich Gäste',
    where: {
      title: 'Entdecken, Karte, Suche',
      body: 'Deine Events stehen in Entdecken und auf der Karte, an dem Tag, an dem sie laufen. Dein Place steht in der Suche und hat eine eigene Seite mit allem, was bei dir ansteht.',
    },
    hours: {
      title: 'Öffnungszeiten',
      body: 'Mit Öffnungszeiten steht direkt an deinem Place, ob und wie lange du offen hast. Im Filter „Jetzt offen“ tauchst du nur auf, wenn wir sie kennen.',
    },
    profile: {
      title: 'Bild, Art, „Gut zu wissen“',
      body: 'Das Bild ist das Erste, was Leute von dir sehen. Die Art (Bar, Club, Café, Biergarten) sagt ihnen, was du bist. „Gut zu wissen“ steht auf deiner Seite.',
      hint: 'Dein Profil steht im Tab „Place“ als einzelne Angaben. Was fehlt, ist gestrichelt: Tipp drauf, trag es ein, speichern. Jede Angabe wird für sich gespeichert.',
    },
  },
  events: {
    title: 'Events und Serien',
    what: {
      title: 'Was du posten kannst',
      body: 'Alles, wofür man zu dir kommt: Quiz, Konzert, Karaoke, Party, Markt. Bild, Eintritt und Altersgrenze kannst du dazugeben.',
      hint: 'Wer deinem Place folgt, bekommt eine Mitteilung zu jedem neuen Event und Deal.',
    },
    series: {
      title: 'Es wiederholt sich?',
      body: 'Leg es als Serie an: wöchentlich, alle zwei Wochen oder monatlich. mitda legt die Termine acht Wochen im Voraus an. Einzelne Termine kannst du auslassen.',
    },
    copy: {
      title: 'Nicht alles neu tippen',
      body: '„Duplizieren“ öffnet ein Event oder einen Deal als Kopie. „Aus früherem Event“ nimmt ein altes Event als Vorlage.',
    },
    action: 'Event anlegen',
  },
  deals: {
    title: 'Deals',
    what: {
      title: 'Ein Deal ist für Gruppen',
      body: 'Du legst fest, ab wie vielen Leuten es etwas gibt. Mehrere Staffeln gehen auch: ab 4 gibt’s 10 % auf die Rechnung, ab 8 sind es 20 %. Jede Staffel hat einen Vorteil, auf Wunsch eine Bedingung („ab 20 € Umsatz“) und einen Preis.',
    },
    limits: {
      title: 'Du bestimmst die Grenzen',
      body: 'Pro Gast: wie oft pro Tag, Woche oder Monat. Ohne Angabe ist es einmal pro Tag. Danach hat der Deal für diesen Gast 14 Tage Pause, außer du änderst das im Tab „Place“. Insgesamt: eine Obergrenze pro Tag, Woche oder Monat. Dazu Regeln wie „1× pro Tisch“ oder „Nur mit Reservierung“ und dein Kleingedrucktes.',
      hint: 'Jeden Deal kannst du jederzeit pausieren, auch nur bis morgen.',
    },
    alcohol: {
      title: 'Alkohol',
      body: 'Beim Anlegen sagst du, ob Alkohol drin ist: Bier, Wein und Sekt ab 16, Spirituosen ab 18. Wer zu jung ist, sieht den Deal nicht. Mit einer alkoholfreien Variante sieht er die.',
    },
    examples: {
      title: 'Beispiele',
      body: '„Ab 4 Leuten: 1 Eintritt gratis.“ „Ab 4: 1 Runde Shots aufs Haus.“ „Ab 5: 1 große Portion Nachos aufs Haus.“ Konkret, und die ganze Gruppe hat etwas davon.',
      hint: 'Im Formular gibt’s dafür Vorlagen.',
    },
    tonight: {
      title: 'Heute ist wenig los?',
      body: '„Deal für heute“ legt einen Deal an, der nur heute gilt. Solange wir deine ersten drei Einträge prüfen, schauen wir auch hier vorher drauf.',
    },
    action: 'Deal anlegen',
    actionTonight: 'Deal für heute',
  },
  redeem: {
    title: 'So löst ein Gast ein',
    hint: 'Niemand scannt etwas, niemand tippt einen Code ab.',
    claim: {
      title: '1. Sichern',
      body: 'Der Gast wählt die Gruppengröße und tippt „Deal sichern“. Das hält ihm 15 Minuten lang einen Platz frei, egal wo er gerade ist.',
    },
    activate: {
      title: '2. Vor dir aktivieren',
      body: 'Bei dir hält er „Vor dem Personal aktivieren“ gedrückt. mitda prüft dabei einmal, ob das Handy wirklich bei dir ist. Der Standort wird nicht gespeichert.',
    },
    live: {
      title: '3. Zeigen',
      body: 'Zehn Minuten lang zeigt das Handy das Zeichen von heute (eine Farbe und ein Tier), den Vorteil, die Gruppengröße, deine Regeln und einen Live-Code, der alle 30 Sekunden wechselt. Bei Alkohol steht „Ausweis checken“ dabei.',
    },
    staff: {
      title: 'Was dein Team prüft',
      body: 'Ein Blick: Passt das Zeichen zum „Zeichen von heute“ in Mein Place? Im Zweifel vergleicht dein Team den Live-Code mit der Liste der Einlösungen dort. Ein Screenshot von gestern hat das falsche Zeichen.',
    },
    action: 'Einlösungen ansehen',
  },
  review: {
    title: 'Prüfung',
    first: {
      title: 'Die ersten drei prüfen wir',
      body: 'Deine ersten drei Einträge (Event, Deal oder Serie) schauen wir an, bevor sie live gehen. Bis dahin geht auch eine Änderung noch mal in die Prüfung. Danach ist alles sofort live.',
    },
    always: {
      title: 'Immer geprüft',
      body: 'Name und Adresse deines Places und neue Awareness-Angaben, in der ersten Zeit auch deine Beschreibung. Bis wir durch sind, sehen Gäste den alten Stand.',
    },
    instant: {
      title: 'Sofort live',
      body: 'Öffnungszeiten und das Bild deines Places.',
    },
    where: {
      title: 'Wo du den Stand siehst',
      body: 'Am Eintrag steht „In Prüfung“ oder „Abgelehnt“, mit unserem Grund; eine Angabe deines Places sagt „in Prüfung“. Unter „Heute“ siehst du, was bei uns liegt. Unter „Aktivität“ steht alles der Reihe nach, und du bekommst eine Mitteilung aufs Handy. Bist du per E-Mail angemeldet, kommt auch eine Mail.',
    },
    action: 'Aktivität öffnen',
  },
  team: {
    title: 'Team',
    roles: {
      title: 'Wer darf was',
      body: 'Inhaber:in: alles, auch das Team. Manager:in: Places, Events, Deals und Serien. Personal: sieht, was Gäste heute einlösen, und das Zeichen von heute.',
    },
    invite: {
      title: 'Einladen',
      body: 'Als Inhaber:in teilst du einen Link, zum Beispiel per WhatsApp. Er gilt 7 Tage und für genau eine Person.',
    },
    action: 'Team öffnen',
  },
};

export const en: typeof de = {
  title: 'How mitda works',
  intro: {
    eyebrow: 'For your Place',
    title: 'In short.',
    body: 'mitda shows people what’s on today and brings them to you as a group. Here is how they find you, what you can post and how a deal works at your place.',
  },
  found: {
    title: 'How guests find you',
    where: {
      title: 'Discover, map, search',
      body: 'Your events are in Discover and on the map, on the day they run. Your Place is in search and has its own page with everything coming up at yours.',
    },
    hours: {
      title: 'Opening hours',
      body: 'With opening hours, your Place says right away whether and how long you’re open. The “Open now” filter only lists you when we know them.',
    },
    profile: {
      title: 'Picture, kind, “Good to know”',
      body: 'The picture is the first thing people see of you. The kind (bar, club, café, beer garden) tells them what you are. “Good to know” is on your page.',
      hint: 'Your profile is in the “Place” tab, detail by detail. What is missing has a dashed border: tap it, fill it in, save. Each detail is saved on its own.',
    },
  },
  events: {
    title: 'Events and series',
    what: {
      title: 'What you can post',
      body: 'Anything people come to you for: quiz, concert, karaoke, party, market. You can add a picture, the entry price and an age limit.',
      hint: 'People who follow your Place get a notification for every new event and deal.',
    },
    series: {
      title: 'Does it repeat?',
      body: 'Set it up as a series: weekly, every two weeks or monthly. mitda creates the dates eight weeks ahead. You can skip single dates.',
    },
    copy: {
      title: 'Don’t retype everything',
      body: '“Duplicate” opens an event or a deal as a copy. “From a past event” uses an old event as a template.',
    },
    action: 'New event',
  },
  deals: {
    title: 'Deals',
    what: {
      title: 'A deal is for groups',
      body: 'You decide from how many people there is something. Several tiers work too: 10% off the bill from 4, 20% from 8. Each tier has a perk, a condition if you like (“from €20 spent”) and a price.',
    },
    limits: {
      title: 'You set the limits',
      body: 'Per guest: how often per day, week or month. Unset means once a day. After that the deal pauses for this guest for 14 days, unless you change it in the tab “Place”. In total: a cap per day, week or month. Plus rules like “Once per table” or “Reservation only” and your fine print.',
      hint: 'You can pause any deal at any time, or just until tomorrow.',
    },
    alcohol: {
      title: 'Alcohol',
      body: 'When you create a deal you say whether it includes alcohol: beer, wine and sparkling wine from 16, spirits from 18. People who are too young don’t see the deal. With an alcohol-free version, they see that one.',
    },
    examples: {
      title: 'Examples',
      body: '“From 4 people: 1 free entry.” “From 4: 1 round of shots on the house.” “From 5: 1 large portion of nachos on the house.” Concrete, and the whole group gets something.',
      hint: 'The form has templates for these.',
    },
    tonight: {
      title: 'Quiet tonight?',
      body: '“Deal for today” creates a deal that is only valid today. While we still check your first three entries, we look at this one first too.',
    },
    action: 'New deal',
    actionTonight: 'Deal for today',
  },
  redeem: {
    title: 'How a guest redeems',
    hint: 'Nobody scans anything, nobody types in a code.',
    claim: {
      title: '1. Claim',
      body: 'The guest picks the group size and taps “Claim deal”. That holds a spot for 15 minutes, wherever they are.',
    },
    activate: {
      title: '2. Activate in front of you',
      body: 'At yours, they hold “Activate in front of the staff”. mitda checks once that the phone really is at your place. The location is not stored.',
    },
    live: {
      title: '3. Show',
      body: 'For ten minutes the phone shows tonight’s sign (a colour and an animal), the perk, the group size, your rules and a live code that changes every 30 seconds. With alcohol it says “check ID” too.',
    },
    staff: {
      title: 'What your team checks',
      body: 'One look: does the sign match “Tonight’s sign” in My Place? If in doubt, compare the live code with the list of redemptions there. A screenshot from yesterday has the wrong sign.',
    },
    action: 'See redemptions',
  },
  review: {
    title: 'Review',
    first: {
      title: 'We check the first three',
      body: 'We look at your first three entries (event, deal or series) before they go live. Until then a change goes back into review too. After that everything is online at once.',
    },
    always: {
      title: 'Always checked',
      body: 'The name and address of your Place and new awareness signals, and at the start your description too. Until we’re done, guests see the previous state.',
    },
    instant: {
      title: 'Live at once',
      body: 'Opening hours and your Place’s picture.',
    },
    where: {
      title: 'Where you see the state',
      body: 'The entry says “In review” or “Rejected”, with our reason; a detail of your Place says “in review”. “Today” shows what is with us. “Activity” lists everything in order, and you get a notification on your phone. If you signed in by email, you get a mail too.',
    },
    action: 'Open activity',
  },
  team: {
    title: 'Team',
    roles: {
      title: 'Who may do what',
      body: 'Owner: everything, including the team. Manager: Places, events, deals and series. Staff: see what guests redeem today, and tonight’s sign.',
    },
    invite: {
      title: 'Invite',
      body: 'As the owner you share a link, for example on WhatsApp. It is valid for 7 days and for exactly one person.',
    },
    action: 'Open team',
  },
};
