// Home-screen widgets (docs/design/SYSTEM_INTEGRATION.md "Home-screen widgets"): what each one shows, and when.
// Pure (no imports), so node:test loads it. A widget can't fetch: the app hands it every card it will need, each with
// the moment it starts to apply (`from`), and the layout (card.ios.tsx; on Android the Kotlin in modules/mitda-widgets)
// picks the one for the entry's time.

/**
 * One face of a widget, in the app's own parts (docs/design/SYSTEM_INTEGRATION.md "Look"). Every string is final: the
 * widget runtime has no i18n and no formatter. An icon is the platform's own name for it (an SF Symbol on iOS, a
 * Material Symbol on Android), a face a picture file.
 */
export type Card = {
  /** Small, on top: "Heute", "Samstag", "Gestern", "Abstimmung". Never the widget's own name. */
  label?: string;
  labelIcon?: string;
  /** The big figure: a time ("20:00"), or a count ("4") with its word beside it (`bigNote`: "unterwegs"). */
  big?: string;
  bigNote?: string;
  /** May be empty when `big` says it all. */
  title: string;
  /** A card that only says nothing is on: its title is set quieter. */
  quiet?: boolean;
  /** As on the app's cards (`EventMeta`): the time, then where. */
  time?: string;
  where?: string;
  line?: string;
  lineIcon?: string;
  /** Further short lines (a vote's options). */
  more?: string[];
  /** The deal's hem, as on the app's cards: the group size ("4+") and its words. Never what the deal is (AGE.md). */
  deal?: { size: string; label: string };
  /** A file in the widgets directory. */
  image?: string;
  /** The picture is a tile beside the text (medium only), not the ground: the big figure stays on a calm surface. */
  tile?: boolean;
  /** "Foto: Name": a free stock photo's credit goes wherever the photo goes (CC BY). */
  credit?: string;
  /** Without a photo: the app's brand art (`brandArtFor`), the category's colours. `on` is the text on it, in light and dark. */
  art?: { bg: string; shape: string; on: string };
  /** A large icon in the top corner: the art's category mark, or an empty card's sign. */
  mark?: string;
  /** People as the app's pictures (`AvatarStack`), and how many more there are. */
  faces?: string[];
  facesMore?: number;
  /** Medium only, Heute Abend: what else is on. */
  rows?: { title: string; time: string; where: string; deal?: string }[];
  rowsLabel?: string;
  /** Medium only, Crew: one row per person or group. */
  people?: { faces: string[]; name: string; line: string }[];
  /** Where a tap goes (an app path). */
  url: string;
};
export type Slot = { from: number; card: Card };

/** Something to show: an event or place, already worded. */
export type Entry = Omit<Card, 'rows' | 'rowsLabel' | 'people'> & {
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
  /** Whether any widget is on the home screen. Without one nothing is fetched. iOS answers later, and not at all in older builds. */
  placed?(): boolean | Promise<boolean>;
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
 * the next two as rows (under `rowsLabel`, if the night has one); it changes whenever one ends. A night with nothing
 * left, and everything after `end`, is `empty`.
 */
export function tonightSlots(nights: { from: number; rowsLabel?: string; entries: Entry[] }[], empty: Card, end: number): Slot[] {
  const slots: Slot[] = [];
  nights.forEach((night, i) => {
    const close = nights[i + 1]?.from ?? end;
    for (const at of [night.from, ...night.entries.map((e) => e.until).filter((u) => u > night.from && u < close)]) {
      const [lead, ...rest] = night.entries.filter((e) => e.until > at);
      const rows = rest.slice(0, MEDIUM_ROWS).map((e) => ({ title: e.title, time: e.time ?? '', where: e.where ?? '', deal: e.deal?.size }));
      slots.push({ from: at, card: lead ? { ...card(lead), rows, rowsLabel: rows.length ? night.rowsLabel : undefined } : empty });
    }
  });
  return dedupe([...slots, { from: end, card: empty }]);
}

const card = ({ until: _until, ...entry }: Entry, label?: string): Card => (label ? { ...entry, label } : entry);

/**
 * "Als Nächstes": each fixed thing from the end of the one before it, under its weekday (`day`) and `today` on its own
 * day, then `ask` ("Wie war's?") until `askUntil`, and `rest` (an open vote, something saved, "nothing planned")
 * whenever nothing is fixed.
 */
export function nextSlots(
  fixed: (Entry & { startsAt: number; dayFrom: number; day: string })[],
  labels: { today: string; ask: string; askKicker: string },
  rest: Card,
  now: number,
  askMs: number,
): Slot[] {
  const things = fixed.filter((f) => f.until > now).sort((a, b) => a.startsAt - b.startsAt);
  const slots: Slot[] = things.length ? [] : [{ from: now, card: rest }];
  things.forEach((f, i) => {
    const from = i === 0 ? now : things[i - 1].until;
    slots.push({ from, card: thing(f, f.dayFrom <= from ? labels.today : f.day) });
    if (f.dayFrom > from) slots.push({ from: f.dayFrom, card: thing(f, labels.today) });
    const next = things[i + 1];
    // The morning after, unless the next thing is already close.
    if (!next || next.dayFrom > f.until) {
      slots.push({ from: f.until, card: { label: labels.askKicker, title: labels.ask, line: f.title, image: f.image, tile: true, credit: f.credit, url: '/plans' } });
      const back = Math.min(f.until + askMs, next?.dayFrom ?? Infinity);
      if (!next || back < next.dayFrom) slots.push({ from: back, card: rest });
    }
  });
  return dedupe(slots);
}

const thing = ({ startsAt: _startsAt, dayFrom: _dayFrom, day: _day, ...entry }: Entry & { startsAt: number; dayFrom: number; day: string }, label: string) => card(entry, label);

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

/** Someone who is out: `face` their picture, `title` and `line` where and when, if they said. */
export type CrewOut = { name: string; face?: string; title?: string; line?: string };
/** A plan of the crew: `time` "Sa., 20:00", `line` who is in, `faces` their pictures. */
export type CrewPlan = { title: string; time: string; line: string; startsAt: number; faces?: string[] };
/** As `AvatarStack`: up to this many pictures, one fewer when a "+n" follows. */
const FACES = 4;
const PEOPLE_ROWS = 3;

/** "Lena", "Lena und Max", "Lena, Max +2" */
export function names(list: string[], and: string): string {
  if (list.length <= 2) return list.join(` ${and} `);
  return `${list.slice(0, 2).join(', ')} +${list.length - 2}`;
}

/**
 * "Crew": who is out tonight, for CREW_FRESH_MS after `heardAt` (when the server last said so); then, and after the
 * night's end, only what can't go stale: the crew's next fixed plan, or the quiet card.
 * One person out is their picture, name and where; several are the pictures, the count and the names, and in medium a
 * row each for those who said where, the rest in one row.
 */
export function crewSlots(
  out: CrewOut[],
  plans: CrewPlan[],
  labels: { out: string; and: string; icon?: string; place?: string; quiet: Card },
  heardAt: number,
  now: number,
  nightEnd: number,
): Slot[] {
  const url = labels.quiet.url;
  const faces = (list: (string | undefined)[]) => list.slice(0, list.length > FACES ? FACES - 1 : FACES).flatMap((f) => f ?? []);
  const calm = (at: number): Card => {
    const plan = plans.filter((p) => p.startsAt > at).sort((a, b) => a.startsAt - b.startsAt)[0];
    return plan ? { title: plan.title, time: plan.time, line: plan.line, faces: faces(plan.faces ?? []), url } : labels.quiet;
  };
  const where = (o: CrewOut) => [o.title, o.line].filter(Boolean).join(' · ');
  const stale = Math.min(heardAt + CREW_FRESH_MS, nightEnd);
  const slots: Slot[] = [{ from: now, card: calm(now) }];
  if (out.length && now < stale) {
    const [one] = out;
    const said = out.filter((o) => o.title);
    // Those who said where get a row each; everyone else shares the last one.
    const own = said.slice(0, said.length < out.length || said.length > PEOPLE_ROWS ? PEOPLE_ROWS - 1 : PEOPLE_ROWS);
    const rest = out.filter((o) => !own.includes(o));
    slots[0] = {
      from: now,
      card:
        out.length === 1
          ? { title: one.name, line: where(one) || labels.out, lineIcon: one.title ? labels.place : undefined, faces: faces([one.face]), url }
          : {
              labelIcon: labels.icon,
              big: String(out.length),
              bigNote: labels.out,
              title: '',
              line: names(out.map((o) => o.name), labels.and),
              faces: faces(out.map((o) => o.face)),
              facesMore: out.length > FACES ? out.length - (FACES - 1) : undefined,
              people: [
                ...own.map((o) => ({ faces: faces([o.face]), name: o.name, line: where(o) })),
                ...(rest.length ? [{ faces: faces(rest.slice(0, 2).map((o) => o.face)), name: names(rest.map((o) => o.name), labels.and), line: labels.out }] : []),
              ],
              url,
            },
    };
    slots.push({ from: stale, card: calm(stale) });
  }
  for (const p of plans) if (p.startsAt > now) slots.push({ from: p.startsAt, card: calm(p.startsAt) });
  return dedupe(slots);
}
