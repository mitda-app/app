// The page "KI" without its words (docs/tech/AI.md "The page"): which task sits where, how a stored value is shown.
// Pure, so node:test loads it.
import type { icons } from '@/constants/theme';

/** The blocks of the list. Every topic of the backend stands in one of them: model.test.ts says when one is missing. */
export const GROUPS = {
  read: ['listing', 'detail', 'site', 'flyer', 'repair'],
  sort: ['duplicates', 'categories', 'places', 'photos', 'hours'],
  write: ['draft', 'post', 'guides', 'translate', 'legal'],
  guard: ['gate', 'moderation', 'audience', 'rules'],
} as const;
export type Group = keyof typeof GROUPS;

export const TASK_ICON = {
  listing: 'language', detail: 'calendar', site: 'store', flyer: 'image', repair: 'repair',
  duplicates: 'same', categories: 'deal', places: 'place', photos: 'story', hours: 'time',
  draft: 'edit', post: 'share', guides: 'list', translate: 'translate', legal: 'terms', gate: 'shield', moderation: 'approachable', audience: 'group', rules: 'student',
} as const satisfies Record<(typeof GROUPS)[Group][number], keyof typeof icons>;
export const GROUP_COLOR = { read: 'violet', sort: 'green', write: 'blue', guard: 'orange' } as const satisfies Record<Group, string>;
export type Known = keyof typeof TASK_ICON;
export const isKnown = (task: string): task is Known => Object.hasOwn(TASK_ICON, task);
export const groupOf = (task: string) => (Object.keys(GROUPS) as Group[]).find((g) => (GROUPS[g] as readonly string[]).includes(task));

/** What a rule is mostly about, as its icon among the rules of one source. */
const FIELD_ICON = {
  startsAt: 'time', endsAt: 'time', hours: 'time', price: 'costs', age: 'idCard', fitAge: 'idCard', ticketUrl: 'tickets', picture: 'image', photo: 'image',
  categories: 'deal', kind: 'deal', place: 'place', url: 'link', title: 'edit', description: 'edit', event: 'block', gone: 'block', same: 'same',
} as const satisfies Record<string, keyof typeof icons>;
export const fieldIcon = (field: string | null) => (field && Object.hasOwn(FIELD_ICON, field) ? FIELD_ICON[field as keyof typeof FIELD_ICON] : 'student');

const ENOUGH = 5; // decisions before a share says anything
/** The task people correct most, to name on top of the page; none while all is well or nobody decided much yet. */
export const weakest = <T extends { last: readonly boolean[] }>(tasks: readonly T[]): T | undefined =>
  tasks
    .filter((x) => x.last.length >= ENOUGH && x.last.includes(false))
    .map((x) => ({ x, kept: x.last.filter(Boolean).length / x.last.length }))
    .sort((a, b) => a.kept - b.kept)[0]?.x;

/** The words a rule quotes first („Einlass“), its shortest name on the chart. */
export const quoted = (text: string) => /[„"“]([^„"“”]{2,24})[“"”]/.exec(text)?.[1];

const SHOWN = 90;
/** A stored value in a line: an address by its end, a day the German way, a long text cut. Words and codes stay as they are. */
export function shortValue(field: string, value: string): string {
  if (/^https?:\/\//.test(value)) {
    const u = URL.canParse(value) ? new URL(value) : null;
    const path = u?.pathname.replace(/\/+$/, '') ?? '';
    return u ? (path ? `…/${path.split('/').at(-1)!.slice(-40)}` : u.host.replace(/^www\./, '')) : value.slice(0, 40);
  }
  const day = /^(\d{4})-(\d\d)-(\d\d)( \d\d:\d\d)?$/.exec(value);
  if (day) return `${+day[3]}.${+day[2]}.${day[4] ?? ''}`;
  if (field === 'categories') return value;
  const flat = value.replace(/\s+/g, ' ').trim();
  return flat.length > SHOWN ? `${flat.slice(0, SHOWN - 1)}…` : flat;
}
