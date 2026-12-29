// Einstellungen → Mitteilungen: the kinds of push, also the names of Android's notification channels (src/utils/push.ts).
export const de = {
  drop: { label: 'Wochenend-Drop', hint: 'Donnerstags um 17:00: 5 Tipps fürs Wochenende.' },
  plans: { label: 'Pläne und Runden', hint: 'Stimmen, Zusagen, deine Crew und Änderungen an deinen Plänen.' },
  places: { label: 'Places und Events', hint: 'Neues von dem, was du merkst und dem du folgst.' },
  morning: { label: 'Der Morgen danach', hint: 'Wie war’s gestern?' },
  news: { label: 'Neues von mitda', hint: 'Selten: große Abende, Feste und was neu ist.' },
  tips: { label: 'Tipps für deinen Place', hint: 'Höchstens zweimal pro Woche: ein freier Abend, ein guter Abend, ein Ziel in Reichweite.' },
  mail: {
    title: 'Per Mail',
    push: { label: 'Deine Pläne und Runden', hint: 'Wenn sich etwas ändert und kein Handy mit mitda bei dir klingelt.' },
    notice: { label: 'Dein Place', hint: 'Was live ist und was sich tut. Lehnen wir etwas ab, schreiben wir dir immer.' },
  },
};

export const en: typeof de = {
  drop: { label: 'Weekend Drop', hint: 'Thursdays at 17:00: 5 picks for the weekend.' },
  plans: { label: 'Plans and rounds', hint: 'Votes, answers, your crew and changes to your plans.' },
  places: { label: 'Places and events', hint: 'News from what you save and who you follow.' },
  morning: { label: 'The morning after', hint: 'How was last night?' },
  news: { label: 'News from mitda', hint: 'Rarely: big nights, festivals and what is new.' },
  tips: { label: 'Tips for your Place', hint: 'Twice a week at most: a free evening, a good night, a goal within reach.' },
  mail: {
    title: 'By mail',
    push: { label: 'Your plans and rounds', hint: 'When something changes and you have no phone with mitda that rings.' },
    notice: { label: 'Your place', hint: 'What is live and what is going on. If we turn something down, we always write to you.' },
  },
};
