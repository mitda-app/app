// "Wie komm ich heim?" in Überrasch mich and on Pläne (docs/tech/SURPRISE_ME.md item 5, TRANSIT.md "Plans"), and the
// evening on another day with "Das machen wir" (SURPRISE_ME.md v4).
// Registered as the `evening` namespace in de.ts / en.ts. The stop and walk wording is the home section's (home.from*).
export const de = {
  // After the last stop's time, and the one row under it (also the hint on the "Als Nächstes" card).
  until: 'bis %{time}',
  lastHome: 'Letzte Bahn heim %{time}',
  late: 'Letzte Bahn %{time} – danach wird’s teuer',
  gone: 'Von hier fährt heute nichts mehr heim',
  firstAt: 'Erste Verbindung um %{time}',
  // Rebuild the evening to end in time, and back.
  fit: 'Rechtzeitig heim',
  fitHint: 'Abend bis %{time} neu planen',
  stay: 'Bis zum Schluss bleiben',
  stayHint: 'Ohne Rücksicht auf die letzte Bahn planen',
  // No home on this device yet.
  ask: 'Wo musst du hin?',
  askHint: 'Dann endet der Abend vor deiner letzten Bahn.',
  // An evening on another day: "nothing tonight" is about that night.
  goneThen: 'Von hier fährt dann nichts mehr heim',
  // The start pill on another day ("Sa. ab 19:00"), and a day with too little on, with the way to the next one.
  startOn: '%{day} ab %{time}',
  fewOn: '%{day} ist wenig los.',
  emptyOn: '%{day} steht nichts an.',
  mixDay: '%{day} mischen',
  // The evening becomes a yes/no for the group (convex/plans.ts createEvening).
  decide: 'Das machen wir',
};

export const en: typeof de = {
  until: 'until %{time}',
  lastHome: 'Last ride home %{time}',
  late: 'Last ride %{time} – after that it gets pricey',
  gone: 'Nothing runs home from here tonight',
  firstAt: 'First connection at %{time}',
  fit: 'Get home in time',
  fitHint: 'Replan the evening to end by %{time}',
  stay: 'Stay till the end',
  stayHint: 'Plan without the last ride',
  ask: 'Where are you headed?',
  askHint: 'Then the evening ends before your last ride.',
  goneThen: 'Nothing runs home from here that night',
  startOn: '%{day} from %{time}',
  fewOn: '%{day}: not much on.',
  emptyOn: '%{day}: nothing on.',
  mixDay: 'Try %{day}',
  decide: 'Let’s do this',
};
