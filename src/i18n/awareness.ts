// Awareness and safe-space signals on places and events. Keys of `signal`: convex/lib/awareness.ts (the fixed list).
// Dashboard strings: ./manage/awareness.ts. The filter chip's label is `filter.awareness` (de.ts / en.ts).
export const de = {
  badge: 'Awareness',
  title: 'Awareness',
  // Shown under the list: who says so, and that we looked at it. No promise beyond that.
  source: 'Angaben vom Place, von mitda geprüft.',
  signal: {
    awareness_team: {
      // On the awareness block's marks: two words at most.
      short: 'Team vor Ort',
      label: 'Awareness-Team vor Ort',
      hint: 'Geschulte Leute, die du jederzeit ansprechen kannst, wenn etwas nicht stimmt.',
    },
    awareness_concept: {
      short: 'Konzept',
      label: 'Awareness-Konzept',
      hint: 'Es gibt feste Regeln gegen Übergriffe und Diskriminierung, und das Team kennt sie.',
    },
    queer_friendly: {
      short: 'Queer-freundlich',
      label: 'Queer-freundlich',
      hint: 'Queere Menschen sind hier ausdrücklich willkommen.',
    },
    approachable: {
      short: 'Ansprechbar',
      label: 'Ansprechbar bei Belästigung',
      hint: 'Das Personal ist geschult: Sag einfach Bescheid, dann hilft dir jemand, ohne Aufsehen.',
    },
    free_water: {
      short: 'Wasser kostenlos',
      label: 'Kostenloses Leitungswasser',
      hint: 'Leitungswasser bekommst du beim Personal, ohne zu zahlen.',
    },
    quiet_room: {
      short: 'Rückzugsraum',
      label: 'Rückzugsraum',
      hint: 'Ein ruhiger Ort, wenn dir alles zu viel wird.',
    },
  },
};

export const en: typeof de = {
  badge: 'Awareness',
  title: 'Awareness',
  source: 'Stated by the place, checked by mitda.',
  signal: {
    awareness_team: {
      short: 'Team on site',
      label: 'Awareness team on site',
      hint: 'Trained people you can turn to any time when something feels wrong.',
    },
    awareness_concept: {
      short: 'Policy',
      label: 'Awareness policy',
      hint: 'There are clear rules against harassment and discrimination, and the staff know them.',
    },
    queer_friendly: {
      short: 'Queer-friendly',
      label: 'Queer-friendly',
      hint: 'Queer people are explicitly welcome here.',
    },
    approachable: {
      short: 'Staff help',
      label: 'Staff help with harassment',
      hint: 'The staff are trained: just tell them and you get help, discreetly.',
    },
    free_water: {
      short: 'Free water',
      label: 'Free tap water',
      hint: 'You get tap water from the staff without paying.',
    },
    quiet_room: {
      short: 'Quiet room',
      label: 'Quiet room',
      hint: 'A calm place for when it all gets too much.',
    },
  },
};
