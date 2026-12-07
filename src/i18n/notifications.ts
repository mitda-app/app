// Einstellungen → Mitteilungen: the four kinds of push, also the names of Android's notification channels (src/utils/push.ts).
export const de = {
  drop: { label: 'Wochenend-Drop', hint: 'Donnerstags um 17:00: 5 Tipps fürs Wochenende.' },
  plans: { label: 'Pläne und Runden', hint: 'Stimmen, Zusagen, deine Crew und Änderungen an deinen Plänen.' },
  places: { label: 'Places und Events', hint: 'Neues von dem, was du merkst und dem du folgst.' },
  morning: { label: 'Der Morgen danach', hint: 'Wie war’s gestern?' },
};

export const en: typeof de = {
  drop: { label: 'Weekend Drop', hint: 'Thursdays at 17:00: 5 picks for the weekend.' },
  plans: { label: 'Plans and rounds', hint: 'Votes, answers, your crew and changes to your plans.' },
  places: { label: 'Places and events', hint: 'News from what you save and who you follow.' },
  morning: { label: 'The morning after', hint: 'How was last night?' },
};
