// A row of the inbox stream: what it is, whose (venue + level), how long it waits or when it is due, and who has it.
import type { BadgeSpec } from '@/components/form';
import { SwipeAction } from '@/components/swipe-action';
import type { icons } from '@/constants/theme';
import { t } from '@/i18n';

import { dots, ItemRow, Thumb, ThumbIcon } from '../panes';
import type { Entry } from './decide';
import { dueIn, waited } from './logic';

const ICON: Record<Entry['kind'], keyof typeof icons> = {
  report: 'flag',
  thread: 'crew',
  join: 'store',
  claim: 'store',
  event: 'calendar',
  deal: 'deal',
  series: 'repeat',
  placeChange: 'place',
  awareness: 'shield',
  mail: 'mail',
};

/** Another admin has it open right now (their claim is still running). */
export const heldByOther = (e: Entry, clock: number) => !!e.claim && !e.claim.mine && e.claim.until > clock;

/** "startet morgen" for events, "gilt ab morgen" for deals; nothing without a date soon. */
function due(e: Entry, clock: number) {
  const d = dueIn(e.due, clock);
  if (!d) return null;
  return t(`manage.inbox.${e.kind === 'deal' ? 'valid' : 'starts'}.${d.key}`, { count: d.count });
}

/** The row's two lines: kind · venue (level), then how long it waits · when it is due. */
export function rowLines(e: Entry, clock: number) {
  const w = waited(e.waitingSince, clock);
  return [
    dots(
      t(`manage.inbox.kind.${e.kind}`),
      e.venue && t('manage.inbox.venueLine', { name: e.venue.name, trust: t(`manage.inbox.trust.${e.venue.trust}`) }),
      e.lane === 'look' && t('manage.inbox.live'),
    ),
    dots(t(`manage.inbox.waited.${w.key}`, { count: w.count }), due(e, clock)),
  ].join('\n');
}

export function InboxRow({
  entry,
  clock,
  selected,
  onPress,
  onSwipe,
}: {
  entry: Entry;
  clock: number;
  selected?: boolean;
  onPress: () => void;
  /** Phone: swipe right = the card's main button (Freigeben / Gesehen). A shortcut only; the button is in the card. */
  onSwipe?: () => void;
}) {
  const held = heldByOther(entry, clock);
  const badges: BadgeSpec[] = held ? [{ label: t('manage.inbox.heldBy', { name: entry.claim?.name ?? t('manage.inbox.someone') }), tone: 'default' }] : [];
  const event = entry.kind === 'event' ? entry.card : null;
  const row = (
    <ItemRow
      thumb={event ? <Thumb image={event.image} kind="event" seed={event._id} categories={event.categories} /> : <ThumbIcon icon={ICON[entry.kind]} />}
      title={entry.title}
      subtitle={rowLines(entry, clock)}
      badges={badges}
      selected={selected}
      onPress={onPress}
    />
  );
  if (!onSwipe || held) return row;
  return (
    <SwipeAction edge="start" icon="check" label={t(entry.lane === 'look' ? 'manage.inbox.swipeSeen' : 'manage.inbox.swipeApprove')} onAction={onSwipe}>
      {row}
    </SwipeAction>
  );
}
