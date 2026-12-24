// Admin: the background jobs and the searches without a result (screens/manage/admin/watch.tsx). Keys: t('manage.watch.<key>').
// The jobs' own names are in convex/lib/jobs.ts: the push says them too.
export const de = {
  jobs: {
    title: 'Abläufe',
    rowHint: 'Was im Hintergrund von selbst läuft',
    rowOk: 'Läuft alles',
    broken: { one: '1 Ablauf hängt', other: '%{count} Abläufe hängen' },
    ok: 'Läuft alles',
    late: 'Hängt',
    runs: 'Läuft',
    failed: 'Fehler',
    last: 'Zuletzt geklappt %{ago}',
    hint: 'Hängt etwas, bekommst du einen Push, und noch einen, wenn es wieder läuft.',
    empty: 'Noch nichts gelaufen.',
    emptyBody: 'Ein paar Minuten nach dem ersten Start stehen hier alle Abläufe.',
  },
  misses: {
    title: 'Nicht gefunden',
    rowHint: 'Wonach Gäste vergeblich suchen',
    rowCount: { one: '1 Suche ohne Treffer in vier Wochen', other: '%{count} Suchen ohne Treffer in vier Wochen' },
    total: { one: '1-mal in vier Wochen', other: '%{count}-mal in vier Wochen' },
    week: 'diese Woche %{count}',
    hint: 'Nur die Wörter, ohne Person und ohne Gerät. Wer „Nutzung mitzählen“ ausgeschaltet hat, zählt nicht mit.',
    forget: '„%{text}“ von der Liste nehmen',
    forgotten: 'Von der Liste genommen.',
    empty: 'Nichts offen.',
    emptyBody: 'Hier steht, was Gäste gesucht und nicht gefunden haben. Gezählt wird erst, wenn der Schalter „searchMisses“ an ist.',
  },
};

export const en: typeof de = {
  jobs: {
    title: 'Jobs',
    rowHint: 'What runs by itself in the background',
    rowOk: 'All running',
    broken: { one: '1 job is stuck', other: '%{count} jobs are stuck' },
    ok: 'All running',
    late: 'Stuck',
    runs: 'Running',
    failed: 'Error',
    last: 'Last worked %{ago}',
    hint: 'You get a push when something is stuck, and another one when it runs again.',
    empty: 'Nothing has run yet.',
    emptyBody: 'A few minutes after the first start every job is listed here.',
  },
  misses: {
    title: 'Not found',
    rowHint: 'What guests search for in vain',
    rowCount: { one: '1 search without a result in four weeks', other: '%{count} searches without a result in four weeks' },
    total: { one: 'once in four weeks', other: '%{count} times in four weeks' },
    week: '%{count} this week',
    hint: 'Only the words, no person and no device. Whoever switched off usage counting is not counted.',
    forget: 'Take “%{text}” off the list',
    forgotten: 'Taken off the list.',
    empty: 'Nothing open.',
    emptyBody: 'What guests searched for and did not find. Counting starts once the switch “searchMisses” is on.',
  },
};
