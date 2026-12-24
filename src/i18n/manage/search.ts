// Admin: search everywhere (docs/tech/ADMIN.md). Keys: t('manage.search.<key>'). German first; `en` has the same shape.
export const de = {
  label: 'Alles durchsuchen',
  open: 'Suche öffnen',
  title: 'Suche',
  idle: 'Findet jede Seite, Place-Konten, Places, Events, Deals, Leute, Quellen und Schalter.',
  idleKeys: 'Mit Ctrl K oder / landest du hier, Esc leert das Feld, ↑ ↓ und Enter wählen aus.',
  noneTitle: 'Nichts gefunden.',
  none: 'Zu „%{text}“ gibt’s nichts. Probier einen Teil des Namens.',
  kind: { page: 'Seiten', action: 'Machen', venue: 'Place-Konten', place: 'Places', event: 'Events', deal: 'Deals', user: 'Leute', source: 'Quellen', flag: 'Schalter' },
};

export const en: typeof de = {
  label: 'Search everything',
  open: 'Open search',
  title: 'Search',
  idle: 'Finds every page, place accounts, places, events, deals, people, sources and switches.',
  idleKeys: 'Press Ctrl K or / to get here, Esc clears the field, ↑ ↓ and Enter pick.',
  noneTitle: 'Nothing found',
  none: 'Nothing for “%{text}”. Try part of the name.',
  kind: { page: 'Pages', action: 'Do', venue: 'Place accounts', place: 'Places', event: 'Events', deal: 'Deals', user: 'People', source: 'Sources', flag: 'Switches' },
};
