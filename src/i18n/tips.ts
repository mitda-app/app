export const de = {
  // Teach at the point of use (src/utils/tips.ts): each shows until it's done once or dismissed, then never again.
  // Entdecken's welcome card, until the first + (what the app is for).
  welcome: {
    eyebrow: 'Neu hier?',
    eyebrowName: 'Hey %{name}, neu hier?',
    title: 'Rausgehen. Mit deinen Leuten.',
    find: 'Such dir was raus: Events, Orte, was heute geht.',
    collect: 'Sammel 2–5 Sachen mit +. Deine Leute stimmen per Link ab, ganz ohne App.',
    go: 'Ab einer Gruppe gibt’s Deals, und wir sagen dir die letzte Bahn heim.',
    close: 'Schließen',
  },
  // Anchored tips (TipSpot): a title and one line each, pointing at the thing itself.
  vote: { title: 'Abstimmen ohne App', message: 'Deine Leute bekommen einen Link und stimmen einfach im Browser ab.' },
  deal: { title: 'So gehen Gruppen-Deals', message: 'Je mehr ihr seid, desto mehr gibt’s. Kein Gutschein, kein Abo: zeigt den Deal vor Ort.' },
  swipe: { title: 'Schneller: wischen', message: 'Wisch eine Zeile nach rechts, dann ist sie im Plan.' },
  doubleTap: { title: 'Doppeltipp zum Merken', message: 'Tipp zweimal aufs Bild, dann ist es gemerkt. Mit zwei Fingern zoomst du rein.' },
  peek: { title: 'Erst mal reinschauen', message: 'Halt eine Karte gedrückt, dann siehst du sie vorab.' },
};

export const en: typeof de = {
  welcome: {
    eyebrow: 'New here?',
    eyebrowName: 'Hey %{name}, new here?',
    title: 'Go out. With your people.',
    find: 'Find something: events, places, what’s on today.',
    collect: 'Collect 2–5 things with +. Your group votes by link, no app needed.',
    go: 'Groups get deals, and we tell you the last train home.',
    close: 'Close',
  },
  vote: { title: 'Voting needs no app', message: 'Your group gets a link and simply votes in the browser.' },
  deal: { title: 'How group deals work', message: 'The more of you, the more you get. No voucher, no subscription: just show the deal there.' },
  swipe: { title: 'Faster: swipe', message: 'Swipe a row to the right and it’s in the plan.' },
  doubleTap: { title: 'Double-tap to save', message: 'Tap the picture twice and it’s saved. Pinch with two fingers to zoom in.' },
  peek: { title: 'Take a peek first', message: 'Press and hold a card to see it before you open it.' },
};
