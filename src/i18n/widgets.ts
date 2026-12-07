// Home-screen widgets (src/widgets): every string a card can show. The widget can't read i18n at runtime, so the app
// words each card before handing it over. Keys: t('widgets.<key>').
export const de = {
  tonight: 'Heute Abend',
  tomorrow: 'Morgen',
  drop: 'Wochenend-Drop',
  deal: 'Gruppen-Deal',
  // Nothing on, or the app has not been opened for a week.
  emptyTitle: 'Was geht heute?',
  emptyLine: 'Tippen und nachschauen',
  // "Foto: Name" on a free stock photo.
  credit: 'Foto: %{name}',

  next: 'Als Nächstes',
  today: 'Heute',
  // A round's meeting time: "Treffen 19:45"
  meet: 'Treffen %{time}',
  voting: 'Abstimmung läuft',
  votingLine: 'Tippen und festmachen',
  saved: 'Gemerkt',
  askKicker: 'Gestern',
  ask: 'Wie war’s?',

  crew: 'Crew',
  crewTonight: 'Crew · Heute',
  outOne: '%{names} ist unterwegs',
  outMany: '%{names} sind unterwegs',
  and: 'und',
  quietTitle: 'Heute noch niemand unterwegs',
  quietLine: 'Sag deiner Crew, dass du rausgehst',
  // No account, or no crew yet.
  noCrewTitle: 'Deine Crew',
  noCrewLine: 'Entsteht von selbst, wenn ihr zusammen plant',
  // No account: what needs one stays a notice, with a tap to sign in.
  plansTitle: 'Deine Pläne',
  signInLine: 'Mit Konto siehst du sie hier',
};

export const en: typeof de = {
  tonight: 'Tonight',
  tomorrow: 'Tomorrow',
  drop: 'Weekend Drop',
  deal: 'Group deal',
  emptyTitle: 'What’s on tonight?',
  emptyLine: 'Tap to have a look',
  credit: 'Photo: %{name}',

  next: 'Up next',
  today: 'Today',
  meet: 'Meet at %{time}',
  voting: 'Vote is open',
  votingLine: 'Tap to fix it',
  saved: 'Saved',
  askKicker: 'Yesterday',
  ask: 'How was it?',

  crew: 'Crew',
  crewTonight: 'Crew · Tonight',
  outOne: '%{names} is out',
  outMany: '%{names} are out',
  and: 'and',
  quietTitle: 'Nobody out yet tonight',
  quietLine: 'Tell your crew you’re heading out',
  noCrewTitle: 'Your crew',
  noCrewLine: 'Forms by itself when you plan together',
  plansTitle: 'Your plans',
  signInLine: 'Sign in to see them here',
};
