// "Stimmt was nicht?" (docs/tech/LEGAL.md#reports): the link and sheet on event and place pages, plus the admin and venue lists.
export const de = {
  link: 'Stimmt was nicht?',
  title: 'Was stimmt nicht?',
  body: 'Sag uns kurz, was los ist. Wir schauen es uns an.',
  // Keys: convex/lib/report.ts REASONS
  reason: {
    cancelled: 'Fällt aus',
    time: 'Zeit falsch',
    address: 'Ort/Adresse falsch',
    hours: 'Öffnungszeiten falsch',
    price: 'Preis falsch',
    awareness: 'Awareness-Angabe stimmt nicht',
    illegal: 'Unangemessen oder illegal',
    noHours: 'Öffnungszeiten fehlen',
    notHeld: 'Fand nicht statt (Wie war’s?)',
  },
  note: 'Was genau? (freiwillig)',
  noteIllegal: 'Was ist das Problem, und warum?',
  email: 'E-Mail (freiwillig)',
  emailHint: 'Nur damit wir dir den Eingang bestätigen und sagen können, was wir entschieden haben.',
  send: 'Melden',
  thanks: 'Danke, wir schauen uns das an.',
  thanksMail: 'Die Bestätigung kommt gleich per Mail.',
  needReason: 'Such aus, was nicht stimmt.',
  needNote: 'Schreib kurz dazu, was das Problem ist.',
  badEmail: 'Die E-Mail-Adresse sieht nicht richtig aus.',

  // Dashboard: admin queue and the venue's activity page
  admin: {
    title: 'Meldungen',
    gone: 'Gibt’s nicht mehr',
    done: 'Erledigt',
    doneToast: 'Meldung erledigt.',
    replyTo: 'Antwort an %{email}',
  },
  venue: {
    title: 'Von Gästen gemeldet',
    footer: 'Schau kurz drauf und korrigier, was nicht stimmt. Wir haken die Meldung dann ab.',
  },
};

export const en: typeof de = {
  link: 'Something wrong?',
  title: 'What’s wrong?',
  body: 'Tell us briefly what’s up. We’ll take a look.',
  reason: {
    cancelled: 'Cancelled',
    time: 'Wrong time',
    address: 'Wrong place or address',
    hours: 'Wrong opening hours',
    price: 'Wrong price',
    awareness: 'Awareness info isn’t right',
    illegal: 'Inappropriate or illegal',
    noHours: 'Opening hours missing',
    notHeld: 'Didn’t take place (How was it?)',
  },
  note: 'What exactly? (optional)',
  noteIllegal: 'What’s the problem, and why?',
  email: 'Email (optional)',
  emailHint: 'Only so we can confirm we got it and tell you what we decided.',
  send: 'Report',
  thanks: 'Thanks, we’ll take a look.',
  thanksMail: 'A confirmation is on its way to your inbox.',
  needReason: 'Pick what’s wrong.',
  needNote: 'Add a few words about the problem.',
  badEmail: 'That email address doesn’t look right.',

  admin: {
    title: 'Reports',
    gone: 'No longer exists',
    done: 'Done',
    doneToast: 'Report closed.',
    replyTo: 'Reply to %{email}',
  },
  venue: {
    title: 'Reported by guests',
    footer: 'Take a quick look and fix what’s wrong. We’ll then close the report.',
  },
};
