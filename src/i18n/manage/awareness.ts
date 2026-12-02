// Awareness signals in the dashboard: the section of the place and event forms, and the admin queue. Keys: t('manage.awareness.<key>').
// The signals' own labels: ../awareness.ts.
export const de = {
  title: 'Awareness',
  hint: 'Kreuz nur an, was bei euch wirklich so ist. Neue Angaben prüfen wir, bevor Gäste sie sehen.',
  eventHint: 'Nur was für dieses Event dazukommt: Die Angaben deines Places zeigen wir hier automatisch mit. Neue Angaben prüfen wir, bevor Gäste sie sehen.',
  pending: 'In Prüfung: %{list}.',
  rejected: 'Zuletzt nicht übernommen: %{reason}',

  // Admin queue
  queue: 'Awareness-Angaben',
  claimed: 'Neu: %{list}',
  live: 'Schon live: %{list}',
  kind: { place: 'Place', event: 'Event' },
};

export const en: typeof de = {
  title: 'Awareness',
  hint: 'Only tick what is really true at your Place. We check new claims before guests see them.',
  eventHint: 'Only what this event adds: your Place’s signals are shown here automatically. We check new claims before guests see them.',
  pending: 'In review: %{list}.',
  rejected: 'Not accepted last time: %{reason}',

  queue: 'Awareness claims',
  claimed: 'New: %{list}',
  live: 'Already live: %{list}',
  kind: { place: 'Place', event: 'Event' },
};
