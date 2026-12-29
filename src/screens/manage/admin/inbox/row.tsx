// A row of the inbox stream, read at a glance: what it is and whose (venue + level), the one thing worth knowing
// before opening it (what it lacks, what they wrote), how long it waits or when it is due, and who has it.
import { ListRow, ThumbIcon, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { Thumb } from '@/components/thumb';
import type { icons } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDayMonth } from '@/utils/format';

import type { Item } from '../list';
import { dots, type Line } from '../panes';
import type { Rel } from '../thing';
import { datesOf, type Entry, type EntryOf } from './decide';
import { category } from './kit';
import { doubtOf, dueIn, flagOf, isFound, lacks, waited } from './logic';

const ICON: Record<Entry['kind'], keyof typeof icons> = {
  report: 'flag',
  page: 'link',
  gathering: 'mail',
  giveaway: 'tickets',
  dispute: 'group',
  thread: 'crew',
  join: 'store',
  claim: 'store',
  event: 'calendar',
  deal: 'deal',
  series: 'repeat',
  placeChange: 'place',
  place: 'place',
  awareness: 'shield',
  mail: 'mail',
  ask: 'search',
  foundPlace: 'place',
  category: 'calendar',
  repair: 'repair',
  moderation: 'approachable',
};

/** "startet morgen" for events, "gilt ab morgen" for deals, "Ziehung morgen" for giveaways; nothing without a date soon. */
function due(e: Entry, clock: number) {
  const d = dueIn(e.due, clock);
  if (!d) return null;
  return t(`manage.inbox.${e.kind === 'deal' ? 'valid' : e.kind === 'giveaway' ? 'draws' : 'starts'}.${d.key}`, { count: d.count });
}

/** What kind of thing the row is: a source's question says which. */
export function kindOf(e: Entry) {
  if (e.kind === 'ask') return t(`manage.inbox.ask.${e.card.ask === 'new' ? (e.card.spot ? 'newPlace' : 'newEvent') : e.card.ask}`);
  return t(`manage.inbox.kind.${isFound(e) ? 'found' : e.kind}`);
}

/** The same in a row, where the gate's doubt or what the moderation flagged is the news. */
const rowKind = (e: Entry) => (flagOf(e) ? t('manage.inbox.kind.moderation') : doubtOf(e) ? t('manage.inbox.verdict.doubtful') : kindOf(e));

/** What an event lacks, as its card counts it: also a description, which never held up a swipe. */
const gapsOf = (card: EntryOf<'event'>['card']) => [...lacks(card), ...(card.description ? [] : (['description'] as const))];

/** The one thing to know before opening it, from what the row already has. */
function detail(e: Entry, list = false): Line {
  const gaps = (n: number) => n > 0 && t('manage.inbox.gaps', { count: n });
  const flag = flagOf(e);
  // The Place's name stands in the line above already, unless it is another one's.
  if (flag) return dots(t(`manage.inbox.flag.${flag}.row`), 'placeName' in e.card && e.card.placeName !== e.venue?.name && e.card.placeName);
  const doubt = doubtOf(e);
  if (doubt) return dots(t(`manage.inbox.doubt.${doubt}`, { defaultValue: t('manage.inbox.doubt.unclear') }), 'placeName' in e.card && e.card.placeName);
  switch (e.kind) {
    case 'event': {
      const missing = list ? [] : gapsOf(e.card); // the list's badge says it
      return dots(e.card.placeName, missing.length > 0 && t('manage.inbox.lacks', { list: missing.map((m) => t(`manage.inbox.lack.${m}`)).join(', ') }));
    }
    case 'deal':
    case 'series':
      return e.card.placeName;
    case 'placeChange':
      return dots(e.card.pendingChange.name !== e.card.name && e.card.pendingChange.name, gaps(e.card.gaps.length));
    case 'join':
    case 'claim':
      return dots(e.card.address, gaps(e.card.gaps.length));
    case 'awareness':
      return t('manage.awareness.claimed', { list: e.card.pending.map((k) => t(`awareness.signal.${k}.label`)).join(', ') });
    case 'report':
      return t(`report.${e.card.kind === 'round' ? 'round' : 'reason'}.${e.card.reason}`, { defaultValue: e.card.reason });
    case 'dispute':
      return dots(t(`manage.shell.redemptions.dispute.reason.${e.card.reason}`), t('manage.shell.redemptions.group', { count: e.card.groupSize }));
    case 'thread':
      return e.card.preview;
    case 'mail':
      return t('manage.inbox.mailFrom', { from: e.card.from });
    case 'ask':
      return e.card.verdict?.why ?? e.card.source?.name;
    case 'category':
      return t('manage.inbox.verdict.either', { first: category(e.card.guess.first), second: category(e.card.guess.second) });
    case 'repair':
      return t('manage.inbox.verdict.newPage', { count: e.card.count });
    case 'place':
    case 'foundPlace':
      return e.card.address;
    case 'page':
      return e.card.handle && `@${e.card.handle}`;
    case 'moderation':
      return e.card.placeName;
    case 'giveaway':
      return `${e.card.count} ${e.card.prize}`;
    case 'gathering':
      return dots(t('manage.inbox.gathering.asks'), e.card.where === 'home' ? t('manage.inbox.gathering.where.home') : e.card.place);
  }
}

const liveNow = (e: Entry) => e.lane === 'look' || e.kind === 'foundPlace' || e.kind === 'category' || (e.kind === 'moderation' && e.card.live);

/** The row's lines: kind · venue (level), the detail, then how long it waits · when it is due. */
export function rowLines(e: Entry, clock: number) {
  const w = e.waitingSince == null ? null : waited(e.waitingSince, clock);
  return [
    dots(rowKind(e), e.venue && t('manage.inbox.venueLine', { name: e.venue.name, trust: t(`manage.inbox.trust.${e.venue.trust}`) }), liveNow(e) && t('manage.inbox.live')),
    detail(e),
    dots(w && t(`manage.inbox.waited.${w.key}`, { count: w.count }), due(e, clock), 'publishAt' in e.card && e.card.publishAt != null && t('manage.inbox.publishes', { date: formatDayMonth(e.card.publishAt) })),
  ]
    .filter(Boolean)
    .join('\n');
}

/** An entry's picture, or the tile of its kind. */
export function EntryThumb({ entry: e, small }: { entry: Entry; small?: boolean }) {
  if (e.kind === 'event') return <Thumb image={e.card.image} kind="event" seed={e.card._id} categories={e.card.categories} small={small} />;
  if (e.kind === 'placeChange' || e.kind === 'place') return <Thumb image={e.card.image} kind="place" seed={e.card._id} small={small} />;
  if (e.kind === 'foundPlace') return <Thumb image={e.card.image} kind="place" seed={e.card._id} categories={e.card.categories} small={small} />;
  if (e.kind === 'category') return <Thumb image={e.card.event.image} kind="event" seed={e.card.event._id} categories={e.card.event.categories} small={small} />;
  if ((e.kind === 'join' || e.kind === 'claim') && !e.card.noPlace) return <Thumb image={null} kind="place" seed={e.card._id} categories={e.card.category ? [e.card.category] : []} small={small} />;
  if (e.kind === 'moderation' && e.card.image) return <Thumb image={e.card.image} kind={e.card.of === 'place' ? 'place' : 'event'} seed={e.card.targetId} small={small} />;
  if (e.kind === 'repair' && e.card.image) return <Thumb image={e.card.image} kind="place" seed={e.card.sourceId} small={small} />;
  return <ThumbIcon icon={e.kind === 'ask' && e.card.ask === 'duplicate' ? 'same' : ICON[e.kind]} small={small} />;
}

/**
 * What the entry is about, for its relations and history: the event, deal or Place itself, the thing a report or a
 * question means. `other`: it is not what the card shows, so the card offers the way to it. Undefined: nothing of ours yet.
 */
export function aboutOf(e: Entry): (Rel & { other?: boolean }) | undefined {
  const { title } = e;
  switch (e.kind) {
    case 'event':
    case 'deal':
    case 'series':
      return { kind: e.kind, id: e.id, title };
    case 'place':
    case 'placeChange':
    case 'page':
      return { kind: 'place', id: e.id, title };
    case 'foundPlace':
      return { kind: 'place', id: e.card._id, title };
    case 'awareness':
      return { kind: e.card.kind, id: e.card._id, title: e.card.title };
    case 'giveaway':
      return { kind: 'event', id: e.card.eventId, title, other: true };
    case 'moderation':
      return { kind: e.card.of, id: e.card.targetId, title, other: true };
    case 'report':
      return (e.card.kind === 'event' || e.card.kind === 'place') && e.card.title ? { kind: e.card.kind, id: e.card.targetId, title: e.card.title, other: true } : undefined;
    case 'category':
      return { kind: 'event', id: e.card.event._id, title };
    case 'repair':
      return { kind: 'source', id: e.card.sourceId, title, other: true };
    case 'ask':
      return e.card.event ? { kind: 'event', id: e.card.event._id, title: e.card.event.title, other: true } : e.card.place ? { kind: 'place', id: e.card.place._id, title: e.card.place.name, other: true } : undefined;
    default:
      return undefined;
  }
}

/** The entry's badge: who has it, that it is urgent, or that it stands for several dates (convex/lib/dates.ts). */
function badgeOf(entry: Entry, held: string | null | undefined): BadgeSpec | null {
  if (held !== undefined) return { label: t('manage.inbox.heldBy', { name: held ?? t('manage.inbox.someone') }), tone: 'default' };
  if (entry.kind === 'report' || (entry.kind === 'ask' && entry.card.urgent)) return { label: t('manage.inbox.urgent'), tone: 'alert' };
  // The state its card opens with, so what needs a look shows before anything is opened.
  const b = (key: string, tone: BadgeSpec['tone'], options?: object): BadgeSpec => ({ label: t(`manage.inbox.badge.${key}`, options), tone });
  if (flagOf(entry) || doubtOf(entry)) return b('doubt', 'alert');
  switch (entry.kind) {
    case 'event': {
      const dates = datesOf(entry).length;
      if (dates > 1) return { label: t('manage.inbox.dates', { count: dates }), tone: 'default' };
      const missing = gapsOf(entry.card);
      if (missing.length > 0) return missing.length === 1 ? b('lacksOne', 'wait', { what: t(`manage.inbox.lack.${missing[0]}`) }) : b('lacks', 'wait', { count: missing.length });
      return entry.lane === 'review' ? b('ready', 'live') : null;
    }
    case 'join':
      return !entry.card.noPlace && !entry.card.located ? b('noPin', 'wait') : entry.card.match ? b('same', 'ki') : null;
    case 'ask':
      return entry.card.ask === 'duplicate' ? b('same', 'ki') : entry.card.ask === 'change' ? b('changed', 'wait') : entry.card.ask === 'gone' ? b('gone', 'alert') : entry.card.spot ? (entry.card.complete ? b('ready', 'live') : b('gaps', 'wait')) : null;
    case 'placeChange':
      return b('changed', 'wait');
    case 'category':
    case 'repair':
      return b('ki', 'ki');
    default:
      return null;
  }
}

/** An entry as a row of the one list: what it is and what is up with it, whose, how long it waits or when it is due. */
export function entryItem(e: Entry, clock: number, held: string | null | undefined): Pick<Item, 'key' | 'lead' | 'title' | 'line' | 'with' | 'when' | 'badge'> {
  const w = e.waitingSince == null ? null : waited(e.waitingSince, clock);
  return {
    key: e.key,
    lead: (small) => <EntryThumb entry={e} small={small} />,
    title: e.title,
    line: dots(rowKind(e), detail(e, true), liveNow(e) && t('manage.inbox.live')),
    with: [e.venue && { kind: 'venue', id: e.venue.id, title: e.venue.name }],
    when: dots(due(e, clock), w && t(`manage.inbox.waited.${w.key}`, { count: w.count })) || undefined,
    badge: badgeOf(e, held),
  };
}

/** "Mehrere freigeben": an entry with its tick; a tap (`onOpen`) ticks. */
export function TickRow({ entry, lines, ticked, onOpen }: { entry: Entry; lines: string; ticked: boolean; onOpen: (key: string) => void }) {
  return (
    <ListRow
      leading={<EntryThumb entry={entry} />}
      title={entry.title}
      subtitle={lines}
      accessibilityRole="checkbox"
      checked={ticked}
      accessory={null}
      trailing={<Icon name={ticked ? 'checked' : 'unchecked'} size="button" />}
      onPress={() => onOpen(entry.key)}
    />
  );
}

/** Phone: swipe right on a row is the card's main button (Freigeben / Gesehen / Passt). A shortcut only; the button is on the card. */
export const swipeLabel = (e: Entry) => (e.kind === 'foundPlace' ? t('manage.admin.finds.osmPlace.ok') : t(e.lane === 'look' ? 'manage.inbox.swipeSeen' : 'manage.inbox.swipeApprove'));
