// Changes to events (docs/tech/SOCIAL.md "Changes to events"). Keys: t('changes.<key>'). The push texts live on the
// server (convex/lib/notify.ts).
export const de = {
  // Vote page: an option that moved after the plan was made
  newTime: 'Neue Zeit',
  newPlace: 'Neuer Place',

  // Dashboard: cancelling an event
  reasonLabel: 'Grund für die Absage (optional)',
  reasonPlaceholder: 'z. B. Die Band ist krank',
  reasonHint: 'Steht auf der Event-Seite und in der Mitteilung an alle, die dabei sein wollten.',
};

export const en: typeof de = {
  newTime: 'New time',
  newPlace: 'New place',

  reasonLabel: 'Reason for cancelling (optional)',
  reasonPlaceholder: 'e.g. The band is ill',
  reasonHint: 'Shown on the event page and in the notification to everyone who planned to come.',
};
