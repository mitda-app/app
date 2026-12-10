// Live signals (docs/tech/HYPE.md "Live signals"): what is true right now, in words. Never a count of people.
// Keys: t('tonight.<key>'). "Läuft gerade" for a plan is plans.now.
export const de = {
  // The card's one label and the sticker on the page. Only the free seats of a round are a number.
  busy: 'Heute was los',
  round: 'Runde sucht noch %{count}',
  // Instead of "Offen bis 23 Uhr" in the last hour; `time` as in hours.ts ("23", "23:30").
  closes: 'Schließt um %{time} Uhr',
  // An event, where its day stands ("Gleich los · Weltecho").
  soon: 'Gleich los',
  running: 'Läuft gerade',
  // In front of the deal, where a deal is shown: the card's deal line and the ticket's heading.
  deal: { few: 'Fast weg', now: 'Läuft jetzt', from: 'Heute ab %{time} Uhr' },
};

export const en: typeof de = {
  busy: 'Busy today',
  round: 'Round looking for %{count} more',
  closes: 'Closes at %{time}',
  soon: 'Starting soon',
  running: 'On now',
  deal: { few: 'Almost gone', now: 'On now', from: 'From %{time} today' },
};
