// A row of the inbox stream, read at a glance: what it is and whose (venue + level), the one thing worth knowing
// before opening it (what it lacks, what they wrote), how long it waits or when it is due, and who has it.
import { memo } from 'react';

import { ListRow, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { SwipeAction } from '@/components/swipe-action';
import type { icons } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDayMonth } from '@/utils/format';

import { dots, ItemRow, Thumb, ThumbIcon, type Line } from '../panes';
import { datesOf, type Entry } from './decide';
import { category } from './kit';
import { doubtOf, dueIn, flagOf, isFound, lacks, waited } from './logic';

const ICON: Record<Entry['kind'], keyof typeof icons> = {
  report: 'flag',
  page: 'link',
  gathering: 'mail',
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

/** "startet morgen" for events, "gilt ab morgen" for deals; nothing without a date soon. */
function due(e: Entry, clock: number) {
  const d = dueIn(e.due, clock);
  if (!d) return null;
  return t(`manage.inbox.${e.kind === 'deal' ? 'valid' : 'starts'}.${d.key}`, { count: d.count });
}

/** What kind of thing the row is: a source's question says which. */
export function kindOf(e: Entry) {
  if (e.kind === 'ask') return t(`manage.inbox.ask.${e.card.ask === 'new' ? (e.card.spot ? 'newPlace' : 'newEvent') : e.card.ask}`);
  return t(`manage.inbox.kind.${isFound(e) ? 'found' : e.kind}`);
}

/** The same in a row, where the gate's doubt or what the moderation flagged is the news. */
const rowKind = (e: Entry) => (flagOf(e) ? t('manage.inbox.kind.moderation') : isFound(e) && doubtOf(e) ? t('manage.inbox.verdict.doubtful') : kindOf(e));

/** The one thing to know before opening it, from what the row already has. */
function detail(e: Entry): Line {
  const gaps = (n: number) => n > 0 && t('manage.inbox.gaps', { count: n });
  const flag = flagOf(e);
  // The Place's name stands in the line above already, unless it is another one's.
  if (flag) return dots(t(`manage.inbox.flag.${flag}.row`), 'placeName' in e.card && e.card.placeName !== e.venue?.name && e.card.placeName);
  switch (e.kind) {
    case 'event': {
      const doubt = isFound(e) && doubtOf(e);
      if (doubt) return dots(t(`manage.inbox.doubt.${doubt}`, { defaultValue: t('manage.inbox.doubt.unclear') }), e.card.placeName);
      const missing = lacks(e.card);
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
    case 'gathering':
      return dots(t('manage.inbox.gathering.asks'), e.card.where === 'home' ? t('manage.inbox.gathering.where.home') : e.card.place);
  }
}

/** The row's lines: kind · venue (level), the detail, then how long it waits · when it is due. */
export function rowLines(e: Entry, clock: number) {
  const w = e.waitingSince == null ? null : waited(e.waitingSince, clock);
  return [
    dots(rowKind(e), e.venue && t('manage.inbox.venueLine', { name: e.venue.name, trust: t(`manage.inbox.trust.${e.venue.trust}`) }), (e.lane === 'look' || e.kind === 'foundPlace' || e.kind === 'category' || (e.kind === 'moderation' && e.card.live)) && t('manage.inbox.live')),
    detail(e),
    dots(w && t(`manage.inbox.waited.${w.key}`, { count: w.count }), due(e, clock), 'publishAt' in e.card && e.card.publishAt != null && t('manage.inbox.publishes', { date: formatDayMonth(e.card.publishAt) })),
  ]
    .filter(Boolean)
    .join('\n');
}

/** An entry's picture, or the tile of its kind. */
export function EntryThumb({ entry: e }: { entry: Entry }) {
  if (e.kind === 'event') return <Thumb image={e.card.image} kind="event" seed={e.card._id} categories={e.card.categories} />;
  if (e.kind === 'placeChange' || e.kind === 'place') return <Thumb image={e.card.image} kind="place" seed={e.card._id} />;
  if (e.kind === 'foundPlace') return <Thumb image={e.card.image} kind="place" seed={e.card._id} categories={e.card.categories} />;
  if (e.kind === 'category') return <Thumb image={e.card.event.image} kind="event" seed={e.card.event._id} categories={e.card.event.categories} />;
  if ((e.kind === 'join' || e.kind === 'claim') && !e.card.noPlace) return <Thumb image={null} kind="place" seed={e.card._id} categories={e.card.category ? [e.card.category] : []} />;
  if (e.kind === 'moderation' && e.card.image) return <Thumb image={e.card.image} kind={e.card.of === 'place' ? 'place' : 'event'} seed={e.card.targetId} />;
  if (e.kind === 'repair' && e.card.image) return <Thumb image={e.card.image} kind="place" seed={e.card.sourceId} />;
  return <ThumbIcon icon={e.kind === 'ask' && e.card.ask === 'duplicate' ? 'same' : ICON[e.kind]} />;
}

/**
 * Memoized, and every prop is a value or a callback that stays the same: moving the selection, a claim or the minute
 * re-renders the rows whose words changed, not the list. `lines`: `rowLines` (the screen holds the clock).
 * `held`: another admin has it open (their name; null when unknown).
 */
export const InboxRow = memo(function InboxRow({
  entry,
  lines,
  held,
  selected,
  ticked,
  onOpen,
  onSwipe,
}: {
  entry: Entry;
  lines: string;
  held?: string | null;
  selected?: boolean;
  /** "Mehrere freigeben": ticked or not; a tap (`onOpen`) ticks. */
  ticked?: boolean;
  onOpen: (key: string) => void;
  /** Phone: swipe right = the tile's main button (Freigeben / Gesehen / Passt). A shortcut only; the button is in the tile. */
  onSwipe?: (entry: Entry) => void;
}) {
  const badges: (BadgeSpec | false)[] = [
    held !== undefined && { label: t('manage.inbox.heldBy', { name: held ?? t('manage.inbox.someone') }), tone: 'default' },
    // Urgent is a word, never a colour.
    entry.kind === 'ask' && entry.card.urgent && { label: t('manage.inbox.urgent'), tone: 'default' },
    // One found event on several dates is one row (convex/lib/dates.ts).
    datesOf(entry).length > 1 && { label: t('manage.inbox.dates', { count: datesOf(entry).length }), tone: 'default' },
  ];
  if (ticked !== undefined) {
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
  const row = <ItemRow thumb={<EntryThumb entry={entry} />} title={entry.title} subtitle={lines} badges={badges} selected={selected} onPress={() => onOpen(entry.key)} />;
  if (!onSwipe || held !== undefined) return row;
  const label = entry.kind === 'foundPlace' ? t('manage.admin.finds.osmPlace.ok') : t(entry.lane === 'look' ? 'manage.inbox.swipeSeen' : 'manage.inbox.swipeApprove');
  return (
    <SwipeAction edge="start" icon="check" label={label} onAction={() => onSwipe(entry)}>
      {row}
    </SwipeAction>
  );
});
