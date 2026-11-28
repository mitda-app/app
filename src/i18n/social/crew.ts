// Crew, friend signals, follow a place or an organizer (docs/tech/SOCIAL.md). Keys: t('social.crew.<key>').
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
  visibleHint: 'Aus heißt: Niemand sieht, was du dir merkst, wofür du stimmst oder wo du warst.',

  following: 'Folge ich',
  followingEmptyTitle: 'Du folgst noch niemandem.',
  followingEmpty: 'Noch nichts. Folgen kannst du auf der Seite einer Location oder eines Events.',
  organizer: 'Veranstalter',
  unfollow: 'Entfolgen',
  unfollowLabel: '%{name} entfolgen',
  unfollowed: 'Du folgst %{name} nicht mehr.',

  emptyTitle: 'Noch keine Crew',
  empty: 'Mach einen Plan und schick den Link rum. Wer abstimmt, ist dabei.',
  toFeed: 'Plan machen',

  guestTitle: 'Deine Crew findet sich von allein',
  guest: 'Wer bei deinen Plänen abstimmt, landet hier. Dafür brauchst du einen Account.',
  signIn: 'Anmelden',

  follow: 'Folgen',
  followed: 'Folge ich',
  followToast: 'Notiert. Wir melden uns, sobald hier was ansteht.',
  followToastNamed: 'Notiert. Wir melden uns, sobald %{name} was Neues hat.',
  // The sheet on an event page whose place and organizer can both be followed: a switch each.
  followSheetTitle: 'Wem folgen?',
  followSheetBody: 'Wir melden uns, sobald dort was Neues ansteht.',
  followPlace: 'Ort: %{name}',
  followOrganizer: 'Veranstalter: %{name}',

  notify: 'Crew Bescheid sagen',
  notified: 'Crew weiß Bescheid',
  tooMany: 'Deine Crew weiß heute schon oft Bescheid. Morgen wieder.',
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
  visibleHint: 'Off means nobody sees what you save, vote for or where you’ve been.',

  following: 'Following',
  followingEmptyTitle: 'You’re not following anyone yet.',
  followingEmpty: 'Nothing yet. You can follow on a place’s or an event’s page.',
  organizer: 'Organizer',
  unfollow: 'Unfollow',
  unfollowLabel: 'Unfollow %{name}',
  unfollowed: 'You no longer follow %{name}.',

  emptyTitle: 'No crew yet',
  empty: 'Make a plan and send the link round. Whoever votes is in.',
  toFeed: 'Make a plan',

  guestTitle: 'Your crew finds itself',
  guest: 'Whoever votes on your plans lands here. You need an account for that.',
  signIn: 'Sign in',

  follow: 'Follow',
  followed: 'Following',
  followToast: 'Noted. We’ll ping you when something’s on here.',
  followToastNamed: 'Noted. We’ll ping you when %{name} has something new.',
  followSheetTitle: 'Follow who?',
  followSheetBody: 'We’ll ping you when something new is on there.',
  followPlace: 'Place: %{name}',
  followOrganizer: 'Organizer: %{name}',

  notify: 'Tell the crew',
  notified: 'Crew knows',
  tooMany: 'Your crew has heard from you a lot today. Try again tomorrow.',
};
