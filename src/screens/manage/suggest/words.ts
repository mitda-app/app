// How a line of "So kennen wir dich" reads (convex/lib/profile.ts keys the lines, this words them in the app's language).
import type { FunctionReturnType } from 'convex/server';

import type { api } from '@convex/_generated/api';
import { wordOf } from '@convex/lib/profile';
import type { icons } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { monthNames, weekdayName } from '@/utils/format';

export type Known = FunctionReturnType<typeof api.profile.lines>['lines'][number];

const k = (key: string, options?: Record<string, unknown>) => t<string>(`manage.suggest.know.${key}`, options);
/** "Dienstags" / "On Tuesdays"; `inside` a sentence without the capital. */
export const onDays = (weekday: number, inside?: boolean) => {
  const day = weekdayName(weekday, 'long');
  const text = i18n.locale === 'en' ? `On ${day}s` : `${day}s`;
  return inside ? text[0].toLowerCase() + text.slice(1) : text;
};
const parts = (key: string) => key.split(':');

export function lineText(l: Known) {
  if (l.text) return l.text.replace(/\.$/, '');
  const [kind, value] = parts(l.key);
  if (kind === 'voice' || kind === 'address') return k(`line.${kind}.${value}`);
  if (kind === 'week') return k('line.week', { day: onDays(+value), title: l.title });
  if (kind === 'quiet') return k('line.quiet', { day: onDays(+value) });
  if (kind === 'word') return k('line.word', { now: wordOf(l.key)?.[1] });
  if (kind === 'size') return k('line.size', { size: value });
  return k('line.short');
}

/** How we know it, or what a line of their own changes. */
export function whyText(l: Known) {
  const [kind, value] = parts(l.key);
  if (l.text) return kind === 'quiet' ? k('why.ownQuiet', { day: onDays(+value, true) }) : k('why.own');
  return k(`why.${kind}`, { month: l.since ? monthNames[new Date(l.since).getMonth()] : '', was: wordOf(l.key)?.[0] });
}

export const quietOf = (l: Known) => (l.key.startsWith('quiet:') && !l.text ? +parts(l.key)[1] : undefined);

const ICONS: Record<string, readonly [keyof typeof icons, 'pink' | 'yellow' | 'violet' | 'green' | 'blue' | 'orange']> = {
  voice: ['quote', 'pink'],
  address: ['replies', 'pink'],
  short: ['edit', 'violet'],
  week: ['repeat', 'yellow'],
  quiet: ['group', 'blue'],
  word: ['bold', 'orange'],
  size: ['deal', 'green'],
};
export const iconOf = (l: Known) => ICONS[parts(l.key)[0]];
export const placeholderOf = (l: Known) => {
  const [kind, value] = parts(l.key);
  return kind === 'quiet' ? k('placeholder.quiet', { day: onDays(+value, i18n.locale === 'en') }) : k('placeholder.other');
};
