// A Place's link page, mitda.de/@handle (docs/tech/PLACE_LINK.md). Keys: t('placeLink.<key>').
export const de = {
  // The Place's own links: fixed kinds with our words, so there is no free label to review.
  links: { menu: 'Speisekarte', booking: 'Tisch reservieren', tickets: 'Tickets', shop: 'Shop', social: 'Social Media', custom: 'Eigener Link', website: 'Website', phone: 'Anrufen' },
  // A profile's logo, for screen readers: whose and where.
  social: '%{place} auf %{name}',
  // Nothing listed: the reason to follow.
  quiet: { title: 'Gerade steht nichts an.', body: 'Wir sagen dir, wenn’s im %{name} wieder losgeht.' },
  // Before the Place is live, shown to its team only.
  preview: { title: 'Vorschau', body: 'Nur dein Team sieht die Seite. Sie geht live, sobald dein Place live ist.' },
  // The foot: why this is a mitda page, what mitda is, what you get, the way in.
  foot: {
    title: '%{name} ist mitda. Du auch?',
    body: 'mitda ist die App fürs Rausgehen: was heute geht, wer mitkommt und wie ihr heimkommt.',
    vote: { title: 'Abstimmen statt 40 Nachrichten', body: 'Ein Link in den Gruppenchat, alle tippen an, fertig.' },
    deal: { title: 'Gruppen-Deals', here: 'Hier ab %{count} Leuten: %{perk}.', body: 'Kommt zusammen, und es gibt was aufs Haus.' },
    home: { title: 'Letzte Bahn heim', body: 'Wir sagen dir, wann du los musst.' },
    trust: 'Kostenlos, kein Abo. Konto jederzeit löschbar.',
    about: 'Was ist mitda?',
  },
  og: '%{name}: Programm, Gruppen-Deals und Öffnungszeiten.',
};

export const en: typeof de = {
  links: { menu: 'Menu', booking: 'Book a table', tickets: 'Tickets', shop: 'Shop', social: 'Social media', custom: 'Your own link', website: 'Website', phone: 'Call' },
  social: '%{place} on %{name}',
  quiet: { title: 'Nothing on right now.', body: 'We’ll tell you when things start again at %{name}.' },
  preview: { title: 'Preview', body: 'Only your team sees this page. It goes live as soon as your Place is live.' },
  foot: {
    title: '%{name} is on mitda. Are you?',
    body: 'mitda is the app for going out: what’s on tonight, who’s coming and how you get home.',
    vote: { title: 'A vote instead of 40 messages', body: 'One link in the group chat, everyone taps, done.' },
    deal: { title: 'Group deals', here: 'Here from %{count} people: %{perk}.', body: 'Come together and something is on the house.' },
    home: { title: 'Last ride home', body: 'We tell you when to leave.' },
    trust: 'Free, no subscription. Delete your account any time.',
    about: 'What is mitda?',
  },
  og: '%{name}: what’s on, group deals and opening hours.',
};
