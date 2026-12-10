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
  // The word under an answer's circle; `answer` stays what a screen reader hears.
  short: { super: 'Super', okay: 'Okay', no: 'Nicht meins' },
  notHeld: 'Fand nicht statt',
  // Asked first when we only know they were interested (a plan, a save), not that they went.
  confirm: 'Warst du dabei?',
  yes: 'Ja',
  no: 'Nein',
  thanks: 'Danke, ist notiert.',
  notHeldThanks: 'Danke, wir schauen uns das an.',
  // The sign-in sheet a guest gets on the first tap (src/screens/nudge).
  nudge: { title: 'Sag’s uns. Dafür brauchst du ein Konto.', body: 'Dann merken wir uns, was dir gefällt, und zeigen dir mehr davon.' },
  // The crew line on places and on later dates of the same series. `count` = how many people `who` names.
  crew: {
    super: { one: '%{who} fand’s super', other: '%{who} fanden’s super' },
    been: { one: '%{who} war schon da', other: '%{who} waren schon da' },
  },
  // After a round night: the people of the round (src/screens/plans/mates.tsx). `count` = how many people `who` names.
  mates: {
    title: 'Gerne wieder mit %{who}?',
    body: 'Sagt ihr beide ja, seid ihr Crew. Sonst erfährt’s niemand.',
    label: 'Mit %{name} gerne wieder losziehen',
    crewNow: { one: 'Du und %{who} seid jetzt Crew', other: 'Neu in deiner Crew: %{who}' },
    noted: { one: 'Sagt %{who} auch ja, seid ihr Crew.', other: 'Wer auch ja sagt, ist ab jetzt deine Crew.' },
  },
};

export const en: typeof de = {
  title: 'How was yesterday?',
  titleOlder: 'How was it?',
  yesterday: 'Yesterday',
  answer: {
    super: 'Loved it',
    okay: 'It was okay',
    no: 'Not my thing',
    absent: 'Wasn’t there',
  },
  short: { super: 'Loved it', okay: 'Okay', no: 'Not for me' },
  notHeld: 'Didn’t take place',
  confirm: 'Were you there?',
  yes: 'Yes',
  no: 'No',
  thanks: 'Thanks, noted.',
  notHeldThanks: 'Thanks, we’ll take a look.',
  nudge: { title: 'Tell us. You need an account for that.', body: 'Then we remember what you like and show you more of it.' },
  crew: {
    super: { one: '%{who} loved it', other: '%{who} loved it' },
    been: { one: '%{who} has been here', other: '%{who} have been here' },
  },
  mates: {
    title: 'Again with %{who}?',
    body: 'If you both say yes, you’re crew. Otherwise nobody finds out.',
    label: 'Go out again with %{name}',
    crewNow: { one: 'You and %{who} are crew now', other: 'New in your crew: %{who}' },
    noted: { one: 'If %{who} says yes too, you’re crew.', other: 'Whoever says yes too joins your crew.' },
  },
};
