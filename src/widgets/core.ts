// Home-screen widgets (docs/design/SYSTEM_INTEGRATION.md "Home-screen widgets"): what each one shows, and when.
// Pure (no imports), so node:test loads it. A widget can't fetch: the app hands it every card it will need, each with
// the moment it starts to apply (`from`), and the layout (card.ios.tsx; on Android the Kotlin in modules/mitda-widgets)
// picks the one for the entry's time.

/** One face of a widget. Every string is final: the widget runtime has no i18n and no formatter. */
export type Card = {
  /** The small line on top: "Heute Abend", "Als Nächstes", "Crew". */
  kicker: string;
  title: string;
  /** "20:00 · Weltecho" */
  line?: string;
  /** The deal burst. */
  badge?: string;
  /** A file in the widgets directory; without one the card is type on the brand colour. */
  image?: string;
  /** "Foto: Name": a free stock photo's credit goes wherever the photo goes (CC BY). */
  credit?: string;
  /** Medium size only. */
  rows?: { title: string; line: string }[];
  /** Crew: first letters, one circle each. */
  faces?: string[];
  /** Android 4×2 only: what a round or a crew plan already knows, beside the card (who is coming as first letters, where it meets). */
  side?: { faces: string[]; line?: string };
  /** Where a tap goes (an app path). */
  url: string;
};
export type Slot = { from: number; card: Card };

/** Something to show: an event or place, already worded. */
export type Entry = Omit<Card, 'kicker' | 'rows' | 'faces'> & {
  /** From when it is no longer worth showing (it is over). */
  until: number;
};

/** The names in app.json (`expo-widgets` → `widgets`), and of the Android widgets (modules/mitda-widgets). */
export type Kind = 'HeuteAbend' | 'AlsNaechstes' | 'Crew';
/** Where the cards go: iOS's widget extension (target.ios.ts) or the Android module (target.android.ts). */
export type Target = {
  /** Before any fetch: the widget shows `first` until its first cards arrive, never an empty box. */
  start(kind: Kind, first: Card): void;
  write(kind: Kind, slots: Slot[], first: Card): void;
  /** The folder (a file URI) the widget can read pictures from. */
  dir(): string | undefined;
  /** Android: nothing switches a card but the cards themselves, so one that can go stale gets its own end (`expire`). */
  strict?: boolean;
  /** Android: whether any widget is on the home screen. Without one nothing is fetched. */
  placed?(): boolean;
  /** Android: `run` is called when a widget is added while the app is alive. */
  watch?(run: () => void): void;
};

export const MIN = 60_000;
/** A crew member "is out tonight" for this long after the app last heard so (owner, 2026-11-30: never more than 30 minutes behind). */
export const CREW_FRESH_MS = 30 * MIN;
const MEDIUM_ROWS = 2;

const dedupe = (slots: Slot[]) => slots.sort((a, b) => a.from - b.from).filter((s, i, all) => i === all.length - 1 || all[i + 1].from !== s.from);

/**
 * "Heute Abend": for each night its best entries in order (best first). The card is the first one not yet over, with
 * the next two as rows; it changes whenever one ends. A night with nothing left, and everything after `end`, is `empty`.
 */
export function tonightSlots(nights: { from: number; kicker: string; entries: Entry[] }[], empty: Card, end: number): Slot[] {
  const slots: Slot[] = [];
  nights.forEach((night, i) => {
    const close = nights[i + 1]?.from ?? end;
    for (const at of [night.from, ...night.entries.map((e) => e.until).filter((u) => u > night.from && u < close)]) {
      const [lead, ...rest] = night.entries.filter((e) => e.until > at);
      slots.push({ from: at, card: lead ? { ...card(lead, night.kicker), rows: rest.slice(0, MEDIUM_ROWS).map((e) => ({ title: e.title, line: e.line ?? '' })) } : { ...empty, kicker: night.kicker } });
    }
  });
  return dedupe([...slots, { from: end, card: empty }]);
}

const card = ({ until: _until, ...entry }: Entry, kicker: string): Card => ({ ...entry, kicker });

/**
 * "Als Nächstes": each fixed thing from the end of the one before it (`today` instead of `kicker` on its own day), then
 * `ask` ("Wie war's?") until `askUntil`, and `rest` (an open vote, something saved, tonight's pick) whenever nothing is fixed.
 */
export function nextSlots(
  fixed: (Entry & { startsAt: number; dayFrom: number })[],
  labels: { kicker: string; today: string; ask: string; askKicker: string },
  rest: Card,
  now: number,
  askMs: number,
): Slot[] {
  const things = fixed.filter((f) => f.until > now).sort((a, b) => a.startsAt - b.startsAt);
  const slots: Slot[] = things.length ? [] : [{ from: now, card: rest }];
  things.forEach((f, i) => {
    const from = i === 0 ? now : things[i - 1].until;
    slots.push({ from, card: card(f, f.dayFrom <= from ? labels.today : labels.kicker) });
    if (f.dayFrom > from) slots.push({ from: f.dayFrom, card: card(f, labels.today) });
    const next = things[i + 1];
    // The morning after, unless the next thing is already close.
    if (!next || next.dayFrom > f.until) {
      slots.push({ from: f.until, card: { kicker: labels.askKicker, title: f.title, line: labels.ask, image: f.image, credit: f.credit, url: '/plans' } });
      const back = Math.min(f.until + askMs, next?.dayFrom ?? Infinity);
      if (!next || back < next.dayFrom) slots.push({ from: back, card: rest });
    }
  });
  return dedupe(slots);
}

/** `card` is never shown past `until`: from then on `then` stands in its place. */
export function expire(slots: Slot[], card: Card, until: number, then: Card): Slot[] {
  if (until === Infinity) return slots;
  const out = slots.map((s) => (s.card === card && s.from >= until ? { ...s, card: then } : s));
  const showing = out.filter((s) => s.from < until).at(-1)?.card === card;
  return showing && !out.some((s) => s.from === until) ? dedupe([...out, { from: until, card: then }]) : out;
}

/** The latest start among the options still on (a vote is over after that night), or undefined without one. */
export function lastStart(options: { startsAt: number; cancelled?: boolean }[]): number | undefined {
  const starts = options.filter((o) => !o.cancelled).map((o) => o.startsAt);
  return starts.length ? Math.max(...starts) : undefined;
}

export type CrewOut = { name: string; title?: string; line?: string };
export type CrewPlan = { title: string; line: string; startsAt: number; faces?: string[] };

/** "Lena", "Lena und Max", "Lena, Max +2" */
export function names(list: string[], and: string): string {
  if (list.length <= 2) return list.join(` ${and} `);
  return `${list.slice(0, 2).join(', ')} +${list.length - 2}`;
}

/**
 * "Crew": who is out tonight, for CREW_FRESH_MS after `heardAt` (when the server last said so); then, and after the
 * night's end, only what can't go stale: the crew's next fixed plan, or the quiet card.
 */
export function crewSlots(
  out: CrewOut[],
  plans: CrewPlan[],
  labels: { kicker: string; tonight: string; one: string; many: string; and: string; quiet: Card },
  heardAt: number,
  now: number,
  nightEnd: number,
): Slot[] {
  const url = labels.quiet.url;
  const calm = (at: number): Card => {
    const plan = plans.filter((p) => p.startsAt > at).sort((a, b) => a.startsAt - b.startsAt)[0];
    return plan ? { kicker: labels.kicker, title: plan.title, line: plan.line, ...(plan.faces?.length ? { side: { faces: plan.faces } } : {}), url } : labels.quiet;
  };
  const stale = Math.min(heardAt + CREW_FRESH_MS, nightEnd);
  const slots: Slot[] = [{ from: now, card: calm(now) }];
  if (out.length && now < stale) {
    const who = names(out.map((o) => o.name), labels.and);
    const first = out.find((o) => o.title);
    slots[0] = {
      from: now,
      card: {
        kicker: labels.tonight,
        title: (out.length === 1 ? labels.one : labels.many).replace('%{names}', who),
        line: first ? [out.length > 1 ? first.name : '', first.title, first.line].filter(Boolean).join(' · ') : undefined,
        faces: out.slice(0, 4).map((o) => o.name.slice(0, 1).toUpperCase()),
        rows: out.filter((o) => o !== first && o.title).slice(0, MEDIUM_ROWS).map((o) => ({ title: o.name, line: [o.title, o.line].filter(Boolean).join(' · ') })),
        url,
      },
    };
    slots.push({ from: stale, card: calm(stale) });
  }
  for (const p of plans) if (p.startsAt > now) slots.push({ from: p.startsAt, card: calm(p.startsAt) });
  return dedupe(slots);
}
