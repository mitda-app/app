// Awareness and safe-space signals on places and events. Keys of `signal`: convex/lib/awareness.ts (the fixed list).
// Dashboard strings: ./manage/awareness.ts. The filter chip's label is `filter.awareness` (de.ts / en.ts).
export const de = {
  badge: 'Awareness',
  title: 'Awareness',
  // Shown under the list: who says so, and that we looked at it. No promise beyond that.
  source: 'Angaben vom Place, von mitda geprüft.',
  signal: {
    awareness_team: {
      label: 'Awareness-Team vor Ort',
      hint: 'Geschulte Leute, die du den ganzen Abend ansprechen kannst, wenn etwas nicht stimmt.',
    },
    awareness_concept: {
      label: 'Awareness-Konzept',
      hint: 'Es gibt feste Regeln gegen Übergriffe und Diskriminierung, und das Team kennt sie.',
    },
    queer_friendly: {
      label: 'Queer-freundlich',
      hint: 'Queere Menschen sind hier ausdrücklich willkommen.',
    },
    approachable: {
      label: 'Ansprechbar bei Belästigung',
      hint: 'Das Personal ist geschult: Sag an der Bar Bescheid, dann hilft dir jemand, ohne Aufsehen.',
    },
    free_water: {
      label: 'Kostenloses Leitungswasser',
      hint: 'Leitungswasser bekommst du an der Bar, ohne zu zahlen.',
    },
    quiet_room: {
      label: 'Rückzugsraum',
      hint: 'Ein ruhiger Ort, wenn dir alles zu viel wird.',
    },
  },
};

export const en: typeof de = {
  badge: 'Awareness',
  title: 'Awareness',
  source: 'Stated by the Place, checked by mitda.',
  signal: {
    awareness_team: {
      label: 'Awareness team on site',
      hint: 'Trained people you can turn to all night when something feels wrong.',
    },
    awareness_concept: {
      label: 'Awareness policy',
      hint: 'There are clear rules against harassment and discrimination, and the staff know them.',
    },
    queer_friendly: {
      label: 'Queer-friendly',
      hint: 'Queer people are explicitly welcome here.',
    },
    approachable: {
      label: 'Staff help with harassment',
      hint: 'The staff are trained: tell someone at the bar and you get help, discreetly.',
    },
    free_water: {
      label: 'Free tap water',
      hint: 'You get tap water at the bar without paying.',
    },
    quiet_room: {
      label: 'Quiet room',
      hint: 'A calm place for when it all gets too much.',
    },
  },
};
