// "Weniger davon" (docs/tech/RANKING.md): the "Warum sehe ich das?" sheet behind a pick's reason line, its toast, the
// sign-up gate for guests and the list under Konto → Interessen.
export const de = {
  title: 'Warum sehe ich das?',
  // One sentence per reason. Keys: the `Reason` kinds of convex/lib/rank.ts, `crew` for the crew line, `none` for a pick without a reason.
  why: {
    follow: 'Weil du dem Place oder den Leuten dahinter folgst. Was von ihnen kommt, zeigen wir dir zuerst.',
    interest: 'Weil %{category} dein Ding ist: Du hast es ausgesucht, oder du merkst dir so was öfter.',
    hype: 'Weil das gerade viele auf dem Schirm haben: Es wird oft gemerkt und eingeplant.',
    tier: 'Weil wir es für einen der besten Tipps halten. Den Platz kann niemand kaufen.',
    explore: 'Weil es mal was anderes ist als das, was du sonst magst. So verpasst du nichts Neues.',
    crew: 'Weil jemand aus deiner Crew es auf dem Schirm hat.',
    none: 'Weil es zu den besten Sachen an diesem Tag gehört.',
  },
  // The choices: they name what "davon" means.
  category: 'Weniger %{category}',
  place: 'Nichts mehr von %{place}',
  series: 'Diese Reihe nicht mehr',
  note: 'Gilt für deine Empfehlungen. In der Liste, auf der Karte und in der Suche findest du weiter alles.',
  done: 'Alles klar. %{what}.',

  // Konto → Interessen: the turned-down things as picked chips
  mine: 'Weniger davon',
  mineHint: 'Das empfehlen wir dir seltener oder gar nicht mehr. Tipp eins an, um es zurückzunehmen.',

  nudge: { title: 'Sag uns, wovon du weniger willst.', body: 'Mit Konto merken wir uns das, und deine Tipps passen besser zu dir.' },
};

export const en: typeof de = {
  title: 'Why am I seeing this?',
  why: {
    follow: 'Because you follow the place or the people behind it. What they put on comes first.',
    interest: 'Because %{category} is your thing: you picked it, or you keep saving things like this.',
    hype: 'Because lots of people have it on their radar right now: it gets saved and planned a lot.',
    tier: 'Because we think it’s one of the best tips. Nobody can buy that spot.',
    explore: 'Because it’s something different from what you usually like. That way you don’t miss new things.',
    crew: 'Because someone from your crew has it on their radar.',
    none: 'Because it’s among the best things on that day.',
  },
  category: 'Less %{category}',
  place: 'Nothing more from %{place}',
  series: 'Not this series anymore',
  note: 'Applies to your recommendations. You’ll still find everything in the list, on the map and in search.',
  done: 'Got it. %{what}.',

  mine: 'Less of this',
  mineHint: 'We recommend these less often or not at all. Tap one to take it back.',

  nudge: { title: 'Tell us what you want less of.', body: 'With an account we remember it, and your tips fit you better.' },
};
