export const de = {
  // Teach at the point of use (src/utils/tips.ts): each shows until it's done once or dismissed, then never again.
  // Entdecken's welcome card, until the first + (what the app is for).
  welcome: {
    eyebrow: 'Neu hier?',
    eyebrowName: 'Hey %{name}, neu hier?',
    title: 'Rausgehen. Mit deinen Leuten.',
    find: 'Such dir was raus: Events und Places.',
    collect: 'Sammel mit +, was infrage kommt. Deine Leute stimmen per Link ab, ohne App.',
    go: 'Ab einer Gruppe gibt’s Deals, und wir sagen dir die letzte Bahn heim.',
  },
  // Anchored tips (TipSpot): a title and one line each, pointing at the thing itself.
  vote: { title: 'Das ist dein Plan', message: 'Sammel, was zur Wahl steht. Deine Leute stimmen per Link ab, ohne App.' },
  deal: { title: 'So gehen Gruppen-Deals', message: 'Je mehr ihr seid, desto mehr gibt’s. Kein Gutschein, kein Abo: zeigt den Deal vor Ort.' },
  swipe: { title: 'Schneller: wischen', message: 'Wisch eine Zeile nach rechts, dann ist sie im Plan.' },
  doubleTap: { title: 'Doppeltipp zum Merken', message: 'Tipp zweimal aufs Bild, dann ist es gemerkt. Mit zwei Fingern zoomst du rein.' },
  peek: { title: 'Erst mal reinschauen', message: 'Halt eine Karte gedrückt, dann siehst du sie vorab.' },
  // Pläne's + (docs/tech/INVITATIONS.md).
  gather: { title: 'Selbst was starten', message: 'WG-Party, Geburtstag, Kicken im Park: Lad deine Leute per Link ein, ohne App.' },
};

export const en: typeof de = {
  welcome: {
    eyebrow: 'New here?',
    eyebrowName: 'Hey %{name}, new here?',
    title: 'Go out. With your people.',
    find: 'Find something: events and places.',
    collect: 'Collect what’s in the running with +. Your group votes by link, no app needed.',
    go: 'Groups get deals, and we tell you the last train home.',
  },
  vote: { title: 'This is your plan', message: 'Collect what’s up for choice. Your people vote by link, no app needed.' },
  deal: { title: 'How group deals work', message: 'The more of you, the more you get. No voucher, no subscription: just show the deal there.' },
  swipe: { title: 'Faster: swipe', message: 'Swipe a row to the right and it’s in the plan.' },
  doubleTap: { title: 'Double-tap to save', message: 'Tap the picture twice and it’s saved. Pinch with two fingers to zoom in.' },
  peek: { title: 'Take a peek first', message: 'Press and hold a card to see it before you open it.' },
  gather: { title: 'Start something yourself', message: 'House party, birthday, a kickabout in the park: invite your people by link, no app needed.' },
};
