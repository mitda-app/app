// A place as an option of a plan (docs/tech/SHARING.md "Places in a plan"): "Wann?" in the share sheet, and what a
// place option says on the vote page.
export const de = {
  when: 'Wann?',
  day: 'Tag',
  time: 'Uhrzeit',
  whenError: 'Die Zeit ließ sich nicht ändern. Versuch’s nochmal.',
  // Under "Wann?": the planner decides, we only say what the opening hours say.
  closedAt: 'Laut Öffnungszeiten dann geschlossen: %{places}',
  closedThen: 'Dann geschlossen',
  gone: 'Nicht mehr verfügbar',
};

export const en: typeof de = {
  when: 'When?',
  day: 'Day',
  time: 'Time',
  whenError: 'Couldn’t change the time. Try again.',
  closedAt: 'Closed then, going by the opening hours: %{places}',
  closedThen: 'Closed then',
  gone: 'No longer available',
};
