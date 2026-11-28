// Opening hours of places (docs/tech/DATA_MODEL.md#opening-hours). Keys: t('hours.<key>').
export const de = {
  // Cards and the place page
  openUntil: 'Offen bis %{time}',
  openAlways: 'Durchgehend offen',
  opens: 'Öffnet %{time} Uhr',
  closedToday: 'Heute geschlossen',
  unknown: 'Zeiten unbekannt',
  // A full hour inside those lines: "Offen bis 2". With minutes it is always "2:30".
  hour: '%{h}',

  // Place page
  title: 'Öffnungszeiten',
  closed: 'zu',
  checkMaps: 'In deiner Karten-App nachschauen',
  // No hours: the lookup also tells us, so we add them.
  lookUp: 'Öffnungszeiten nachschauen',
  lookUpHint: 'Wissen wir noch nicht. Schau nach, dann wissen’s bald alle.',
  // Back from the maps app
  thanksTitle: 'Danke!',
  thanksBody: 'Wir tragen die Öffnungszeiten nach, damit du beim nächsten Mal nicht suchen musst.',
  thanksOk: 'Gern',
  osm: 'Zeiten: OpenStreetMap',

  // Dashboard: place form
  formHint: 'Pro Tag zum Beispiel „18-3“ oder „11:30-14, 18-23“. Leer heißt geschlossen. Lässt du alles leer, steht beim Ort „Zeiten unbekannt“. Änderungen sind sofort sichtbar.',
  exceptions: 'Ausnahmen',
  exceptionsHint: 'Ein Datum pro Zeile, zum Beispiel „24.12.2026: zu“ oder „31.12.2026: 18-5“.',
  bad: 'Das können wir nicht lesen. So geht’s: 18-3',
  badException: 'Das können wir nicht lesen. So geht’s: 24.12.2026: zu',
  formError: 'Schau noch mal auf die Öffnungszeiten.',

  // Admin: OpenStreetMap import
  importHint: 'Sucht für Orte ohne Zeiten den passenden Eintrag in OpenStreetMap (gleicher Name, höchstens 50 m entfernt). Was nicht eindeutig lesbar ist, bleibt leer.',
  import: 'Zeiten aus OpenStreetMap holen',
  importDone: { zero: 'Nichts gefunden (%{checked} Orte ohne Zeiten).', one: '1 von %{checked} Orten hat jetzt Zeiten.', other: '%{count} von %{checked} Orten haben jetzt Zeiten.' },
  importNone: 'Alle Orte haben schon Zeiten.',
  importFailed: 'OpenStreetMap antwortet gerade nicht. Versuch es später noch mal.',
};

export const en: typeof de = {
  openUntil: 'Open until %{time}',
  openAlways: 'Open around the clock',
  opens: 'Opens at %{time}',
  closedToday: 'Closed today',
  unknown: 'Hours unknown',
  hour: '%{h}:00',

  title: 'Opening hours',
  closed: 'closed',
  checkMaps: 'Check in your maps app',
  lookUp: 'Look up the opening hours',
  lookUpHint: 'We don’t know yet. Look them up and soon everyone will.',
  thanksTitle: 'Thanks!',
  thanksBody: 'We’ll add the opening hours, so next time you won’t have to look.',
  thanksOk: 'You’re welcome',
  osm: 'Hours: OpenStreetMap',

  formHint: 'Per day, for example "18-3" or "11:30-14, 18-23". Empty means closed. Leave everything empty and the place says "Hours unknown". Changes show at once.',
  exceptions: 'Exceptions',
  exceptionsHint: 'One date per line, for example "24.12.2026: closed" or "31.12.2026: 18-5".',
  bad: 'We can’t read that. Like this: 18-3',
  badException: 'We can’t read that. Like this: 24.12.2026: closed',
  formError: 'Have another look at the opening hours.',

  importHint: 'Looks up places without hours in OpenStreetMap (same name, at most 50 m away). Anything that can’t be read for sure stays empty.',
  import: 'Get hours from OpenStreetMap',
  importDone: { zero: 'Nothing found (%{checked} places without hours).', one: '1 of %{checked} places now has hours.', other: '%{count} of %{checked} places now have hours.' },
  importNone: 'Every place already has hours.',
  importFailed: 'OpenStreetMap isn’t answering right now. Try again later.',
};
