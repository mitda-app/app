// "Noch mal?" (docs/tech/VISITS.md): the offer a "Wie war's?" card turns into right after "War super".
// The button that starts the vote is `plan.ask`, as everywhere a plan is made.
export const de = {
  title: 'Noch mal?',
  // `names`: the one or two other options of the vote.
  or: 'Oder: %{names}',
  // Read out for the two buttons: object + verb.
  askLabel: 'Abstimmung zu %{title} starten',
  skipLabel: '%{title} überspringen',
};

export const en: typeof de = {
  title: 'Again?',
  or: 'Or: %{names}',
  askLabel: 'Start a vote on %{title}',
  skipLabel: 'Skip %{title}',
};
