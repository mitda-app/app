// A row of the inbox stream, read at a glance: what it is and whose (venue + level), the one thing worth knowing
// before opening it (what it lacks, what they wrote), how long it waits or when it is due, and who has it.
import { memo } from 'react';

import type { BadgeSpec } from '@/components/form';
import { SwipeAction } from '@/components/swipe-action';
import type { icons } from '@/constants/theme';
import { t } from '@/i18n';

import { dots, ItemRow, Thumb, ThumbIcon, type Line } from '../panes';
import { datesOf, type Entry } from './decide';
import { dueIn, isFound, lacks, waited } from './logic';

const ICON: Record<Entry['kind'], keyof typeof icons> = {
  report: 'flag',
  page: 'link',
  gathering: 'crew',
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

/** The one thing to know before opening it, from what the row already has. */
function detail(e: Entry): Line {
  const gaps = (n: number) => n > 0 && t('manage.inbox.gaps', { count: n });
  switch (e.kind) {
    case 'event': {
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
      return e.card.source?.name;
    case 'place':
    case 'foundPlace':
      return e.card.address;
    case 'page':
      return e.card.handle && `@${e.card.handle}`;
    case 'gathering':
      return dots(t('manage.inbox.gathering.asks'), e.card.where === 'home' ? t('manage.inbox.gathering.where.home') : e.card.place);
  }
}

/** The row's lines: kind · venue (level), the detail, then how long it waits · when it is due. */
export function rowLines(e: Entry, clock: number) {
  const w = e.waitingSince == null ? null : waited(e.waitingSince, clock);
  return [
    dots(kindOf(e), e.venue && t('manage.inbox.venueLine', { name: e.venue.name, trust: t(`manage.inbox.trust.${e.venue.trust}`) }), (e.lane === 'look' || e.kind === 'foundPlace') && t('manage.inbox.live')),
    detail(e),
    dots(w && t(`manage.inbox.waited.${w.key}`, { count: w.count }), due(e, clock)),
  ]
    .filter(Boolean)
    .join('\n');
}

function thumb(e: Entry) {
  if (e.kind === 'event') return <Thumb image={e.card.image} kind="event" seed={e.card._id} categories={e.card.categories} />;
  if (e.kind === 'placeChange' || e.kind === 'place') return <Thumb image={e.card.image} kind="place" seed={e.card._id} />;
  if (e.kind === 'foundPlace') return <Thumb image={e.card.image} kind="place" seed={e.card._id} categories={e.card.categories} />;
  return <ThumbIcon icon={ICON[e.kind]} />;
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
  onOpen,
  onSwipe,
}: {
  entry: Entry;
  lines: string;
  held?: string | null;
  selected?: boolean;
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
  const row = <ItemRow thumb={thumb(entry)} title={entry.title} subtitle={lines} badges={badges} selected={selected} onPress={() => onOpen(entry.key)} />;
  if (!onSwipe || held !== undefined) return row;
  const label = entry.kind === 'foundPlace' ? t('manage.admin.finds.osmPlace.ok') : t(entry.lane === 'look' ? 'manage.inbox.swipeSeen' : 'manage.inbox.swipeApprove');
  return (
    <SwipeAction edge="start" icon="check" label={label} onAction={() => onSwipe(entry)}>
      {row}
    </SwipeAction>
  );
});
