// Admin: the frame (tabs, sidebar, "Mehr" hub, setup tools). Keys: t('manage.frame.<key>'). German first; `en` has the same shape.
export const de = {
  nav: { label: 'Admin-Bereiche', today: 'Heute', inbox: 'Eingang', program: 'Programm', organizers: 'Place-Konten', more: 'Mehr' },
  // The groups of the sidebar and of Mehr (screens/manage/admin/pages.ts)
  group: { out: 'Rausgeben', in: 'Reinholen', people: 'Leute', system: 'Betrieb' },
  // The one list (screens/manage/admin/list.tsx)
  list: {
    all: 'Alle',
    count: '%{label} %{n}',
    none: 'Probier einen Teil des Namens.',
    showAll: 'Alle zeigen',
    sort: 'Nach %{column} sortieren',
    sorted: { up: '%{column}, aufsteigend sortiert', down: '%{column}, absteigend sortiert' },
    search: 'Hier suchen',
    rest: 'Alles andere',
    entries: { one: '1 Eintrag', other: '%{count} Einträge' },
    needs: { one: '1 braucht dich', other: '%{count} brauchen dich' },
  },
  // The heads of its table
  col: {
    name: 'Name', state: 'Stand', last: 'Zuletzt', since: 'Seit', who: 'Wer', what: 'Was', mail: 'E-Mail', joined: 'Dabei seit', week: 'Diese Woche', month: 'In vier Wochen', text: 'Text', picks: 'Tipps', next: 'Als Nächstes',
    steps: 'Start', read: 'Gelesen', same: 'Unverändert', does: 'Was er tut', until: 'Läuft ab', changed: 'Geändert', about: 'Zu', places: 'Places', rounds: 'Runden', venue: 'Place-Konto', address: 'Adresse', when: 'Wann',
  },
  new: 'Neu',
  exit: 'Zur Übersicht',
  showMore: { one: '1 weiteren anzeigen', other: '%{count} weitere anzeigen' },
  showMoreRest: { one: '1 noch nicht geladen', other: '%{count} noch nicht geladen' },
  searchKey: 'Ctrl K',
  waiting: { one: '1 wartet im Eingang', other: '%{count} warten im Eingang' },
  more: {
    needs: 'Braucht dich',
    // Mehr at the desk
    all: 'Alle Seiten',
    setup: 'Einrichtung',
    setupHint: 'Brauchst du selten: einmal beim Start einer Stadt, danach nur zum Nachziehen.',
    drop: 'Wochenend-Drop',
    guides: 'Listen',
    links: 'Presse & Posts',
    sources: 'Quellen',
    users: 'Leute',
    repliesShort: 'Antworten',
    log: 'Verlauf',
  },
};

export const en: typeof de = {
  nav: { label: 'Admin sections', today: 'Today', inbox: 'Inbox', program: 'Programme', organizers: 'Place accounts', more: 'More' },
  group: { out: 'Send out', in: 'Bring in', people: 'People', system: 'Operations' },
  list: {
    all: 'All',
    count: '%{label} %{n}',
    none: 'Try part of the name.',
    showAll: 'Show all',
    sort: 'Sort by %{column}',
    sorted: { up: '%{column}, sorted ascending', down: '%{column}, sorted descending' },
    search: 'Search here',
    rest: 'Everything else',
    entries: { one: '1 entry', other: '%{count} entries' },
    needs: { one: '1 needs you', other: '%{count} need you' },
  },
  col: {
    name: 'Name', state: 'State', last: 'Last', since: 'Since', who: 'Who', what: 'What', mail: 'Email', joined: 'Joined', week: 'This week', month: 'In four weeks', text: 'Text', picks: 'Picks', next: 'Next',
    steps: 'Start', read: 'Read', same: 'Unchanged', does: 'What it does', until: 'Expires', changed: 'Changed', about: 'About', places: 'Places', rounds: 'Rounds', venue: 'Place account', address: 'Address', when: 'When',
  },
  new: 'New',
  exit: 'To the overview',
  showMore: { one: 'Show 1 more', other: 'Show %{count} more' },
  showMoreRest: { one: '1 not loaded yet', other: '%{count} not loaded yet' },
  searchKey: 'Ctrl K',
  waiting: { one: '1 waiting in the inbox', other: '%{count} waiting in the inbox' },
  more: {
    needs: 'Needs you',
    all: 'All pages',
    setup: 'Setup',
    setupHint: 'Rarely needed: once when a city starts, then only to catch up.',
    drop: 'Weekend drop',
    guides: 'Lists',
    links: 'Press & posts',
    sources: 'Sources',
    users: 'People',
    repliesShort: 'Replies',
    log: 'History',
  },
};
