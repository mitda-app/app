// The "Pläne" tab since 1.45 (docs/tech/SHARING.md "Braucht dich", docs/tech/CONVERSION.md "Link einfügen"): the
// badge of a vote that is ready to fix, and the pasted vote link. Registered as the `planTab` namespace in de.ts / en.ts.
export const de = {
  // On my own vote once it can be fixed (votes are in, it starts within 48 hours).
  ready: 'Bereit',
  // An evening plan in the tab: the day above its stops is `formatDayDate`; the header counts yes and no alike.
  answered: { one: '1 Person hat geantwortet', other: '%{count} Personen haben geantwortet' },
  // The starter's row for someone who voted in the browser and then got the app, and its sheet.
  link: 'Link einfügen',
  linkHint: 'Schon im Browser abgestimmt? Hol die Abstimmung hierher.',
  linkBody: 'Kopier den Link zur Abstimmung aus dem Chat und füg ihn hier ein.',
  linkLabel: 'Link zur Abstimmung',
  linkAction: 'Zu meinen Plänen',
  linkBad: 'Das ist kein Link zu einer Abstimmung.',
  linkGone: 'Diese Abstimmung gibt es nicht mehr.',
  linkDone: 'Ist jetzt in deinen Plänen.',
  // Without reception, over what the phone kept (src/screens/plans/kept.tsx), and the feed's way there.
  kept: 'Gerade nicht live. Stand %{time}.',
  keptOpen: 'Zu deinen Plänen',
  // On /get?t=…, for the browser tab that stays open behind the store.
  getTip: 'Tipp den Link im Chat nach dem Installieren noch mal an, dann hast du die Abstimmung in der App.',
};

export const en: typeof de = {
  ready: 'Ready',
  answered: { one: '1 person has answered', other: '%{count} people have answered' },
  link: 'Paste a link',
  linkHint: 'Voted in the browser already? Bring the vote over here.',
  linkBody: 'Copy the link to the vote from your chat and paste it here.',
  linkLabel: 'Link to the vote',
  linkAction: 'Add to my plans',
  linkBad: 'That’s not a link to a vote.',
  linkGone: 'This vote no longer exists.',
  linkDone: 'It’s in your plans now.',
  kept: 'Not live right now. As of %{time}.',
  keptOpen: 'Go to your plans',
  getTip: 'Once it’s installed, tap the link in your chat again and the vote opens in the app.',
};
