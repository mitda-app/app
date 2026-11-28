// "Wie war's?" (docs/tech/VISITS.md): the card at the top of the Pläne tab, its sign-in sheet and the crew line it feeds.
export const de = {
  title: 'Wie war’s gestern?',
  // A card from an earlier night is still waiting.
  titleOlder: 'Wie war’s?',
  yesterday: 'Gestern',
  // Keys: convex/lib/visits.ts RATINGS
  answer: {
    super: 'War super',
    okay: 'War okay',
    no: 'Nicht meins',
    absent: 'War nicht da',
  },
  notHeld: 'Fand nicht statt',
  thanks: 'Danke, ist notiert.',
  notHeldThanks: 'Danke, wir schauen uns das an.',
  // The sign-in sheet a guest gets on the first tap (src/screens/nudge).
  nudge: { title: 'Sag’s uns. Dafür brauchst du ein Konto.', body: 'Dann merken wir uns, was dir gefällt, und zeigen dir mehr davon.' },
  // The crew line on places and on later dates of the same series. `count` = how many people `who` names.
  crew: {
    super: { one: '%{who} fand’s super', other: '%{who} fanden’s super' },
    been: { one: '%{who} war schon da', other: '%{who} waren schon da' },
  },
};

export const en: typeof de = {
  title: 'How was last night?',
  titleOlder: 'How was it?',
  yesterday: 'Yesterday',
  answer: {
    super: 'Loved it',
    okay: 'It was okay',
    no: 'Not my thing',
    absent: 'Wasn’t there',
  },
  notHeld: 'Didn’t take place',
  thanks: 'Thanks, noted.',
  notHeldThanks: 'Thanks, we’ll take a look.',
  nudge: { title: 'Tell us. You need an account for that.', body: 'Then we remember what you like and show you more of it.' },
  crew: {
    super: { one: '%{who} loved it', other: '%{who} loved it' },
    been: { one: '%{who} has been here', other: '%{who} have been here' },
  },
};
