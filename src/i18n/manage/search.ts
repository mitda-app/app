// Admin: search everywhere and the section nav (docs/tech/ADMIN.md). Keys: t('manage.search.<key>'). German first; `en` has the same shape.
export const de = {
  label: 'Alles durchsuchen',
  open: 'Suchen',
  title: 'Suchen',
  idleTitle: 'Was suchst du?',
  idle: 'Venues, Orte, Events, Deals und Leute, ab zwei Buchstaben.',
  idleKeys: 'Mit / landest du hier, Esc leert das Feld, ↑ ↓ und Enter wählen aus.',
  noneTitle: 'Nichts gefunden',
  none: 'Zu „%{text}“ gibt’s nichts. Probier einen Teil des Namens.',
  kind: { venue: 'Venues', place: 'Orte', event: 'Events', deal: 'Deals', user: 'Leute' },
  sections: 'Bereiche',
  group: { guide: 'Begleiten', care: 'Pflegen', review: 'Auswerten' },
  waiting: { one: '1 wartet', other: '%{count} warten' },
};

export const en: typeof de = {
  label: 'Search everything',
  open: 'Search',
  title: 'Search',
  idleTitle: 'What are you looking for?',
  idle: 'Venues, places, events, deals and people, from two letters on.',
  idleKeys: 'Press / to get here, Esc clears the field, ↑ ↓ and Enter pick.',
  noneTitle: 'Nothing found',
  none: 'Nothing for “%{text}”. Try part of the name.',
  kind: { venue: 'Venues', place: 'Places', event: 'Events', deal: 'Deals', user: 'People' },
  sections: 'Sections',
  group: { guide: 'Guide', care: 'Look after', review: 'Review' },
  waiting: { one: '1 waiting', other: '%{count} waiting' },
};
