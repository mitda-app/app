// Crew, friend signals, follow a place (docs/tech/SOCIAL.md). Keys: t('social.crew.<key>').
export const de = {
  title: 'Crew',
  hero: 'Deine Crew.',
  intro: 'Wer mit Account bei deinen Plänen abstimmt, ist drin. Von allein, keiner muss wen adden.',
  strip: 'Deine Crew',

  // People in one line: "Lena", "Lena und Max", "Lena, Max und 3 weitere".
  two: '%{a} und %{b}',
  more: { one: '%{a}, %{b} und noch jemand', other: '%{a}, %{b} und %{count} weitere' },
  // `count` = how many people `who` names.
  signal: { one: '%{who} hat’s auf dem Schirm', other: '%{who} haben’s auf dem Schirm' },

  members: 'Crew',
  remove: 'Entfernen',
  removeLabel: '%{name} entfernen',
  removed: '%{name} ist raus.',
  removeTitle: 'Aus der Crew nehmen',
  removeConfirm: '%{name} für immer rausnehmen? Ihr seht dann nichts mehr voneinander.',
  cancel: 'Abbrechen',

  visible: 'Crew sieht, was ich merke',
  visibleHint: 'Aus heißt: Niemand sieht, was du dir merkst oder wofür du stimmst.',

  following: 'Folge ich',
  followingEmptyTitle: 'Du folgst noch keinem Laden.',
  followingEmpty: 'Noch nichts. Folgen kannst du auf der Seite einer Location.',

  emptyTitle: 'Noch keine Crew',
  empty: 'Mach einen Plan und schick den Link rum. Wer abstimmt, ist dabei.',
  toFeed: 'Plan machen',

  guestTitle: 'Deine Crew findet sich von allein',
  guest: 'Wer bei deinen Plänen abstimmt, landet hier. Dafür brauchst du einen Account.',
  signIn: 'Anmelden',

  follow: 'Folgen',
  followed: 'Folge ich',

  notify: 'Crew Bescheid sagen',
  notified: 'Crew weiß Bescheid',
};

export const en: typeof de = {
  title: 'Crew',
  hero: 'Your crew.',
  intro: 'Whoever votes on your plans with an account is in. By itself, nobody has to add anybody.',
  strip: 'Your crew',

  two: '%{a} and %{b}',
  more: { one: '%{a}, %{b} and one more', other: '%{a}, %{b} and %{count} more' },
  signal: { one: '%{who} has an eye on it', other: '%{who} have an eye on it' },

  members: 'Crew',
  remove: 'Remove',
  removeLabel: 'Remove %{name}',
  removed: '%{name} is out.',
  removeTitle: 'Take out of the crew',
  removeConfirm: 'Take %{name} out for good? You won’t see anything of each other after that.',
  cancel: 'Cancel',

  visible: 'Crew sees what I save',
  visibleHint: 'Off means nobody sees what you save or vote for.',

  following: 'Following',
  followingEmptyTitle: 'You’re not following a place yet.',
  followingEmpty: 'Nothing yet. You can follow on a place’s page.',

  emptyTitle: 'No crew yet',
  empty: 'Make a plan and send the link round. Whoever votes is in.',
  toFeed: 'Make a plan',

  guestTitle: 'Your crew finds itself',
  guest: 'Whoever votes on your plans lands here. You need an account for that.',
  signIn: 'Sign in',

  follow: 'Follow',
  followed: 'Following',

  notify: 'Tell the crew',
  notified: 'Crew knows',
};
