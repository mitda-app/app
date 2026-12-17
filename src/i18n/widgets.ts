// Home-screen widgets (src/widgets): every string a card can show. The widget can't read i18n at runtime, so the app
// words each card before handing it over. Keys: t('widgets.<key>').
export const de = {
  drop: 'Wochenend-Drop',
  deal: 'Gruppen-Deal',
  // Above the next two of the night, in medium.
  also: 'Auch heute',
  // Nothing on, or the app has not been opened for a week.
  emptyTitle: 'Heute steht nichts an',
  // "Foto: Name" on a free stock photo.
  credit: 'Foto: %{name}',

  today: 'Heute',
  // An open vote: "Abstimmung", then "3 zur Wahl".
  voting: 'Abstimmung',
  toChoose: 'zur Wahl',
  saved: 'Gemerkt',
  askKicker: 'Gestern',
  ask: 'Wie war’s?',
  nextEmpty: 'Noch nichts geplant',

  // "4 unterwegs", and what a person's line says when they did not say where.
  out: 'unterwegs',
  and: 'und',
  quietTitle: 'Noch niemand unterwegs',
  // No account, or no crew yet.
  noCrewTitle: 'Deine Crew',
  noCrewLine: 'Entsteht von selbst, wenn ihr zusammen plant',
  // No account: what needs one stays a notice, with a tap to sign in.
  plansTitle: 'Deine Pläne',
  signInLine: 'Mit Konto siehst du sie hier',
};

export const en: typeof de = {
  drop: 'Weekend Drop',
  deal: 'Group deal',
  also: 'Also tonight',
  emptyTitle: 'Nothing on tonight',
  credit: 'Photo: %{name}',

  today: 'Today',
  voting: 'Vote',
  toChoose: 'to choose from',
  saved: 'Saved',
  askKicker: 'Yesterday',
  ask: 'How was it?',
  nextEmpty: 'Nothing planned yet',

  out: 'out',
  and: 'and',
  quietTitle: 'Nobody out yet',
  noCrewTitle: 'Your crew',
  noCrewLine: 'Forms by itself when you plan together',
  plansTitle: 'Your plans',
  signInLine: 'Sign in to see them here',
};
