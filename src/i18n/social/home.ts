// "Bin daheim" (docs/tech/SOCIAL.md): the round's quick message, the crew card and the arrival notification.
// Keys: t('social.home.<key>'). Positive only, and never a promise that anyone watches out for you.
export const de = {
  say: 'Bin daheim',
  // `count` = how many people `who` names. The toast after saying it.
  told: { one: '%{who} weiß Bescheid.', other: '%{who} wissen Bescheid.' },
  toldNobody: 'Gut heimgekommen.',
  youHome: 'Du bist daheim',
  youHomeAt: '%{time}',
  youHomeTold: { one: '%{time} · %{who} weiß Bescheid', other: '%{time} · %{who} wissen Bescheid' },
  youOut: 'Du bist unterwegs',
  youOutWith: 'Mit %{who}',
  isHome: '%{name} ist daheim',
  whatsapp: 'Auch per WhatsApp sagen',
  // The text that goes to WhatsApp (or the share sheet).
  text: 'Bin gut daheim 🏠',
  // The local notification at the expected arrival (src/live/home-nudge.tsx).
  nudgeTitle: 'Gut heimgekommen?',
  nudgeBody: 'Tipp, dann wissen %{who} Bescheid.',
  nudgeAlone: 'Sag’s deiner Gruppe.',
};

export const en: typeof de = {
  say: 'I’m home',
  told: { one: '%{who} knows.', other: '%{who} know.' },
  toldNobody: 'Glad you’re home.',
  youHome: 'You’re home',
  youHomeAt: '%{time}',
  youHomeTold: { one: '%{time} · %{who} knows', other: '%{time} · %{who} know' },
  youOut: 'You’re out',
  youOutWith: 'With %{who}',
  isHome: '%{name} is home',
  whatsapp: 'Also tell them on WhatsApp',
  text: 'Made it home 🏠',
  nudgeTitle: 'Home already?',
  nudgeBody: 'Tap and %{who} will know.',
  nudgeAlone: 'Let your group know.',
};
