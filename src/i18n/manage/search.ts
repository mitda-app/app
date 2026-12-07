// Admin: search everywhere (docs/tech/ADMIN.md). Keys: t('manage.search.<key>'). German first; `en` has the same shape.
export const de = {
  label: 'Alles durchsuchen',
  open: 'Suche öffnen',
  title: 'Suche',
  idleTitle: 'Was suchst du?',
  idle: 'Place-Konten, Places, Events, Deals und Leute, ab zwei Buchstaben.',
  idleKeys: 'Mit Ctrl K oder / landest du hier, Esc leert das Feld, ↑ ↓ und Enter wählen aus.',
  noneTitle: 'Nichts gefunden.',
  none: 'Zu „%{text}“ gibt’s nichts. Probier einen Teil des Namens.',
  kind: { venue: 'Place-Konten', place: 'Places', event: 'Events', deal: 'Deals', user: 'Leute' },
};

export const en: typeof de = {
  label: 'Search everything',
  open: 'Open search',
  title: 'Search',
  idleTitle: 'What are you looking for?',
  idle: 'Place accounts, places, events, deals and people, from two letters on.',
  idleKeys: 'Press Ctrl K or / to get here, Esc clears the field, ↑ ↓ and Enter pick.',
  noneTitle: 'Nothing found',
  none: 'Nothing for “%{text}”. Try part of the name.',
  kind: { venue: 'Place accounts', place: 'Places', event: 'Events', deal: 'Deals', user: 'People' },
};
