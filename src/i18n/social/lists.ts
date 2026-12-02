export const de = {
  // Bookmark button
  save: 'Merken',
  saved: 'Gemerkt',
  unsave: 'Entfernen',
  unsaved: 'Von der Liste genommen.',
  pickHint: 'Gedrückt halten, um eine Liste auszusuchen',
  pick: 'Liste aussuchen',

  // Save sheet
  sheetTitle: 'Welche Liste?',
  newLabel: 'Name',
  // The sheet when its link names no entry.
  saveGoneTitle: 'Hier fehlt was.',
  saveGone: 'Merken geht auf der Seite eines Events oder Places.',
  newPlaceholder: 'z. B. Bars für Besuch',
  create: 'Liste anlegen',

  // Pläne tab
  mine: 'Gemerkt',
  count: { zero: 'Noch leer', one: '1 gemerkt', other: '%{count} gemerkt' },

  // List page
  label: 'Liste',
  by: 'von %{name}',
  events: 'Events',
  places: 'Places',
  share: 'Liste teilen',
  copied: 'Link kopiert. Ab damit in die Gruppe.',
  rename: 'Umbenennen',
  renamed: 'Umbenannt.',
  renameLabel: 'Name der Liste',
  renameSave: 'Speichern',
  cancel: 'Abbrechen',
  remove: 'Liste löschen',
  removed: 'Liste gelöscht.',
  removeConfirm: 'Die Liste ist dann weg, der Link auch. Wirklich löschen?',
  emptyTitle: 'Hier ist noch nichts drauf.',
  emptyMine: 'Tipp auf das Lesezeichen bei einem Event oder Place.',
  emptyOther: 'Vielleicht ist alles schon vorbei. Im Feed gibt’s Nachschub.',
  toFeed: 'Zum Feed',
  notFound: 'Diese Liste gibt’s nicht (mehr).',

  // Sign-up block for guests
  promptTitle: 'Mach deine eigene Liste.',
  promptSave: 'Merk dir, was gut klingt. Auf jedem Handy.',
  promptShare: 'Ein Link, und alle wissen, wohin.',
  promptFree: 'Kostet nichts, dauert eine Minute.',
  promptCta: 'Eigene Liste starten',

  // Link preview: generic on purpose, the list is a secret link.
  ogTitle: 'Eine Liste für dich.',
  ogDescription: 'Events und Places, die sich jemand gemerkt hat. Schau rein, ganz ohne Account.',

  // Errors
  errorFull: 'Die Liste ist voll. Mehr als 50 passen nicht drauf.',
  errorTooMany: '20 Listen reichen. Lösch erst eine.',
  errorTitle: 'Gib der Liste einen Namen (höchstens 40 Zeichen).',
  error: 'Das hat nicht geklappt. Versuch’s noch mal.',
};

export const en: typeof de = {
  save: 'Save',
  saved: 'Saved',
  unsave: 'Remove',
  unsaved: 'Removed from the list.',
  pickHint: 'Touch and hold to pick a list',
  pick: 'Pick a list',

  sheetTitle: 'Which list?',
  newLabel: 'Name',
  saveGoneTitle: 'Something’s missing.',
  saveGone: 'You can save from an event’s or a place’s page.',
  newPlaceholder: 'e.g. Bars for visitors',
  create: 'Create list',

  mine: 'Saved',
  count: { zero: 'Still empty', one: '1 saved', other: '%{count} saved' },

  label: 'List',
  by: 'by %{name}',
  events: 'Events',
  places: 'Places',
  share: 'Share list',
  copied: 'Link copied. Off to the group chat.',
  rename: 'Rename',
  renamed: 'Renamed.',
  renameLabel: 'List name',
  renameSave: 'Save',
  cancel: 'Cancel',
  remove: 'Delete list',
  removed: 'List deleted.',
  removeConfirm: 'The list will be gone, and so will its link. Really delete it?',
  emptyTitle: 'Nothing on here yet.',
  emptyMine: 'Tap the bookmark on an event or place.',
  emptyOther: 'Maybe it’s all over already. The feed has more.',
  toFeed: 'To the feed',
  notFound: 'This list doesn’t exist (any more).',

  promptTitle: 'Make your own list.',
  promptSave: 'Save what sounds good. On every phone.',
  promptShare: 'One link, and everyone knows where to go.',
  promptFree: 'Costs nothing, takes a minute.',
  promptCta: 'Start your own list',

  ogTitle: 'A list for you.',
  ogDescription: 'Events and places someone saved. Take a look, no account needed.',

  errorFull: 'This list is full. It holds 50 at most.',
  errorTooMany: '20 lists are enough. Delete one first.',
  errorTitle: 'Give the list a name (40 characters at most).',
  error: 'That didn’t work. Try again.',
};
