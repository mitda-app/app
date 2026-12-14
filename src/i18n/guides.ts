// Curated lists ("Listen"), who writes them and the tip line (docs/tech/GUIDES.md). The lists' own sentences (title,
// intro, each "why", the tip) come from the backend as written, in German.
export const de = {
  label: 'Liste',
  title: 'Listen',
  house: 'mitda Redaktion',
  // Entdecken's rail and the groups of "Alle Listen".
  rail: 'Von der Redaktion',
  people: 'Von Leuten aus der Stadt',
  all: 'Alle Listen',
  // A card's second line. `things`: a list with events in it, or one we cannot tell about.
  count: { places: '%{count} Places', things: '%{count} Sachen' },
  // Event and place pages.
  on: 'Steht auf',
  sticker: 'TIPP',
  quote: '„%{tip}“',
  // A list's page.
  by: 'Geschrieben von %{name}',
  missing: 'Diese Liste gibt’s nicht (mehr).',
  goneTitle: 'Hier ist gerade Pause.',
  gone: 'Auf dieser Liste steht im Moment nichts, wo du hinkannst. Die anderen haben was.',
  emptyTitle: 'Die ersten Listen sind in Arbeit.',
  empty: 'Bis dahin: Schau, was heute geht.',
  error: 'Die Liste lädt gerade nicht.',
  // The author sheet.
  author: {
    title: 'Wer schreibt hier?',
    note: '%{name} schreibt für mitda. Kein Place bezahlt für einen Platz auf einer Liste.',
    noteHouse: 'Die Redaktion, das sind wir von mitda. Kein Place bezahlt für einen Platz auf einer Liste.',
    gone: 'Hier schreibt gerade niemand.',
  },
};

export const en: typeof de = {
  label: 'List',
  title: 'Lists',
  house: 'mitda editors',
  rail: 'From the editors',
  people: 'From people in town',
  all: 'All lists',
  count: { places: '%{count} places', things: '%{count} things' },
  on: 'Listed on',
  sticker: 'TIP',
  quote: '“%{tip}”',
  by: 'Written by %{name}',
  missing: 'This list doesn’t exist (anymore).',
  goneTitle: 'Taking a break.',
  gone: 'Nothing on this list is open to you right now. The other lists have something.',
  emptyTitle: 'The first lists are in the works.',
  empty: 'Until then: see what’s on today.',
  error: 'The list isn’t loading right now.',
  author: {
    title: 'Who’s writing?',
    note: '%{name} writes for mitda. No place pays for a spot on a list.',
    noteHouse: 'The editors, that’s us at mitda. No place pays for a spot on a list.',
    gone: 'Nobody is writing here right now.',
  },
};
