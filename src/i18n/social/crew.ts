// Crew, friend signals, follow a place or an organizer (docs/tech/SOCIAL.md). Keys: t('social.crew.<key>').
export const de = {
  title: 'Crew',
  intro: 'Die Leute, mit denen du losziehst.',
  strip: 'Deine Crew',

  // People in one line: "Lena", "Lena und Max", "Lena, Max und 3 weitere".
  two: '%{a} und %{b}',
  more: { one: '%{a}, %{b} und noch jemand', other: '%{a}, %{b} und %{count} weitere' },
  // `count` = how many people `who` names.
  signal: { one: '%{who} hat’s auf dem Schirm', other: '%{who} haben’s auf dem Schirm' },

  members: 'Crew',
  removeLabel: '%{name} entfernen',
  removed: '%{name} ist raus.',
  removeTitle: 'Aus der Crew entfernen',
  removeConfirm: '%{name} für immer rausnehmen? Ihr seht dann nichts mehr voneinander und seid in keiner Runde mehr zusammen.',

  visible: 'Crew sieht, was ich merke',
  visibleHint: 'Aus heißt: Niemand sieht, was du dir merkst, wofür du stimmst, wem du folgst oder wo du warst.',

  following: 'Folge ich',
  followingEmptyTitle: 'Du folgst noch niemandem.',
  followingEmpty: 'Folgen kannst du auf der Seite eines Places oder eines Events.',
  // /following signed out (W14): the `SignIn` block's reason line.
  followingGuest: 'Meld dich an, um Places und Veranstalter:innen zu folgen. Wir melden uns, wenn dort was Neues ansteht.',
  organizer: 'Veranstalter:in',
  unfollow: 'Entfolgen',
  unfollowLabel: '%{name} entfolgen',
  unfollowed: 'Du folgst %{name} nicht mehr.',
  unfollowedHere: 'Du folgst hier nicht mehr.',

  // Nobody yet: what a crew is good for, then the three ways in. A crew is not created, it comes about.
  emptyTitle: 'Hol deine Leute dazu.',
  empty: 'Dann seht ihr, wer heute unterwegs ist und was die anderen vorhaben.',
  ways: 'So kommt jemand rein',
  wayLink: 'Dein Link oder QR-Code',
  wayLinkHint: 'Annehmen, fertig.',
  wayVote: 'Bei deinem Plan abstimmen',
  wayVoteHint: 'Wer mit Konto abstimmt, ist drin.',
  wayAgain: '„Gerne wieder“',
  wayAgainHint: 'Nach einer Runde, wenn ihr beide Ja sagt.',
  waysNote: 'Niemand landet ohne sein Ja in deiner Crew, und du kannst jeden wieder rausnehmen.',

  // /crew signed out: the `SignIn` block's reason line, under the intro above.
  guest: 'Meld dich an, um zu sehen, was deine Crew vorhat.',

  follow: 'Folgen',
  // An event page with one thing to follow: whom, so it is not read as the event.
  followNamed: '%{name} folgen',
  followed: 'Folge ich',
  // Next to the button: crew members who follow it. Three or more: just the count, so it stays one line.
  followedBy: { one: '%{who} folgt', other: '%{who} folgen' },
  followedByMany: '%{count} aus deiner Crew folgen',
  followToast: 'Notiert. Wir melden uns, sobald hier was ansteht.',
  followToastNamed: 'Notiert. Wir melden uns, sobald %{name} was Neues hat.',
  // Where no push can arrive (the web, notifications not allowed): what is true instead.
  followToastQuiet: 'Notiert. Was hier Neues ansteht, findest du unter „Folge ich“.',
  followToastQuietNamed: 'Notiert. Neues von %{name} findest du unter „Folge ich“.',
  followSheetBodyQuiet: 'Was dort Neues ansteht, findest du dann unter „Folge ich“.',
  // The sheet on an event page whose place and organizer can both be followed: a switch each.
  followSheetTitle: 'Wem folgen?',
  followSheetBody: 'Wir melden uns, sobald dort was Neues ansteht.',
  followPlace: 'Place: %{name}',
  followOrganizer: 'Veranstalter:in: %{name}',
  // The sheet when its event is gone (or the link had none).
  followGoneTitle: 'Das Event gibt’s nicht mehr.',
  followGone: 'Folgen kannst du auf der Seite eines Places.',

  notify: 'Crew Bescheid sagen',
  notified: 'Crew weiß Bescheid',
  tooMany: 'Deine Crew weiß heute schon oft Bescheid. Morgen wieder.',

  // Tonight and the crew's plans (src/screens/crew/tonight.tsx). /crew puts each part under its own header.
  tonightTitle: 'Heute Abend',
  plansTitle: 'Was die Crew vorhat',
  out: 'Ich bin heute unterwegs',
  outHint: 'Sag’s deiner Crew, vielleicht kommt wer mit.',
  outTold: 'Deine Crew weiß Bescheid',
  outToldAt: 'Deine Crew weiß: du bist im %{where}',
  // `count` = how many people `who` names.
  joinedOut: { one: '%{who} ist dabei', other: '%{who} sind dabei' },
  isOut: '%{name} ist heute unterwegs',
  join: 'Bin dabei',
  going: { one: '%{who} geht hin', other: '%{who} gehen hin' },

  // The crew link (src/screens/crew/link.tsx): my QR code and link, and the page it opens (/c/<token>).
  link: 'Jemanden dazuholen',
  linkHint: 'Per QR-Code oder Link',
  linkTitle: 'Hol wen in deine Crew.',
  linkBody: 'Zeig den Code oder schick den Link. Wer annimmt, ist drin.',
  linkShareText: 'Komm in meine Crew auf mitda',
  linkQr: 'QR-Code zu deinem Crew-Link',
  joinTitle: '%{name} will dich in der Crew.',
  joinBody: 'Ihr seht dann, was der andere vorhat und auf dem Schirm hat. Rausnehmen geht jederzeit.',
  joinSignIn: 'Meld dich an, um in die Crew zu kommen.',
  joined: 'Du und %{name} seid jetzt Crew.',
  joinGone: 'Den Link gibt’s nicht mehr.',
  joinMine: 'Das ist dein eigener Link.',
  joinMineBody: 'Schick ihn an die Leute, mit denen du losziehst.',
  joinAlready: 'Du und %{name} seid schon Crew.',
  toCrew: 'Zur Crew',
  // Under 14 (MEET_MIN_AGE, docs/tech/AGE.md rule 11): /crew and a crew link say it once, plainly.
  young: 'Die Crew gibt’s ab 14.',
  youngBody: 'Alles andere in mitda geht für dich wie gewohnt.',
  // New in the crew since the person last looked (crew.seen): the row in Pläne and the mark on /crew.
  // `count` = how many people `who` names.
  fresh: { one: '%{who} ist neu in deiner Crew', other: '%{who} sind neu in deiner Crew' },
  freshHint: 'Ihr seht, was ihr vorhabt und auf dem Schirm habt. Rausnehmen geht hier.',
  freshMark: 'Neu',
  joinOgTitle: 'Komm in die Crew',
  joinOgDescription: 'Auf mitda zusammen losziehen: sehen, was die anderen vorhaben.',
};

export const en: typeof de = {
  title: 'Crew',
  intro: 'The people you go out with.',
  strip: 'Your crew',

  two: '%{a} and %{b}',
  more: { one: '%{a}, %{b} and one more', other: '%{a}, %{b} and %{count} more' },
  signal: { one: '%{who} has an eye on it', other: '%{who} have an eye on it' },

  members: 'Crew',
  removeLabel: 'Remove %{name}',
  removed: '%{name} is out.',
  removeTitle: 'Remove from the crew',
  removeConfirm: 'Take %{name} out for good? You won’t see anything of each other after that, and you’ll share no round.',

  visible: 'Crew sees what I save',
  visibleHint: 'Off means nobody sees what you save, vote for, follow or where you’ve been.',

  following: 'Following',
  followingEmptyTitle: 'You’re not following anyone yet.',
  followingEmpty: 'You can follow on a place’s or an event’s page.',
  followingGuest: 'Sign in to follow places and organizers. We’ll ping you when something new is on there.',
  organizer: 'Organizer',
  unfollow: 'Unfollow',
  unfollowLabel: 'Unfollow %{name}',
  unfollowed: 'You no longer follow %{name}.',
  unfollowedHere: 'You no longer follow this.',

  emptyTitle: 'Bring your people in.',
  empty: 'Then you all see who is out tonight and what the others are up to.',
  ways: 'How someone gets in',
  wayLink: 'Your link or QR code',
  wayLinkHint: 'They accept, done.',
  wayVote: 'Voting on your plan',
  wayVoteHint: 'Whoever votes with an account is in.',
  wayAgain: '“Again, gladly”',
  wayAgainHint: 'After a round, when you both say yes.',
  waysNote: 'Nobody ends up in your crew without their yes, and you can take anyone out again.',

  guest: 'Sign in to see what your crew is up to.',

  follow: 'Follow',
  followNamed: 'Follow %{name}',
  followed: 'Following',
  followedBy: { one: '%{who} follows', other: '%{who} follow' },
  followedByMany: '%{count} from your crew follow',
  followToast: 'Noted. We’ll ping you when something’s on here.',
  followToastNamed: 'Noted. We’ll ping you when %{name} has something new.',
  followToastQuiet: 'Noted. What’s new here shows under “Following”.',
  followToastQuietNamed: 'Noted. News from %{name} shows under “Following”.',
  followSheetBodyQuiet: 'What’s new there then shows under “Following”.',
  followSheetTitle: 'Follow who?',
  followSheetBody: 'We’ll ping you when something new is on there.',
  followPlace: 'Place: %{name}',
  followOrganizer: 'Organizer: %{name}',
  followGoneTitle: 'That event is gone.',
  followGone: 'You can follow on a place’s page.',

  notify: 'Tell the crew',
  notified: 'Crew knows',
  tooMany: 'Your crew has heard from you a lot today. Try again tomorrow.',

  tonightTitle: 'Tonight',
  plansTitle: 'What the crew is up to',
  out: 'I’m out tonight',
  outHint: 'Tell your crew, maybe someone tags along.',
  outTold: 'Your crew knows',
  outToldAt: 'Your crew knows: you’re at %{where}',
  joinedOut: { one: '%{who} is in', other: '%{who} are in' },
  isOut: '%{name} is out tonight',
  join: 'I’m in',
  going: { one: '%{who} is going', other: '%{who} are going' },

  link: 'Bring someone in',
  linkHint: 'By QR code or link',
  linkTitle: 'Bring someone into your crew.',
  linkBody: 'Show the code or send the link. Whoever accepts is in.',
  linkShareText: 'Join my crew on mitda',
  linkQr: 'QR code of your crew link',
  joinTitle: '%{name} wants you in the crew.',
  joinBody: 'You’ll each see what the other is up to and has an eye on. You can take someone out any time.',
  joinSignIn: 'Sign in to join the crew.',
  joined: 'You and %{name} are crew now.',
  joinGone: 'That link is gone.',
  joinMine: 'That’s your own link.',
  joinMineBody: 'Send it to the people you go out with.',
  joinAlready: 'You and %{name} are crew already.',
  toCrew: 'To the crew',
  young: 'The crew starts at 14.',
  youngBody: 'Everything else in mitda works for you as usual.',
  fresh: { one: '%{who} is new in your crew', other: '%{who} are new in your crew' },
  freshHint: 'You each see what the other is up to and has an eye on. You can take someone out here.',
  freshMark: 'New',
  joinOgTitle: 'Join the crew',
  joinOgDescription: 'Go out together on mitda: see what the others are up to.',
};
