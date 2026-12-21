import { memo, useContext } from 'react';

import { fitsAge } from '@convex/lib/age';
import { stubLine, stubOf } from '@/components/card-frame';
import type { Names } from '@/components/crew-signal';
import { DealMark } from '@/components/deal-box';
import { ListRow } from '@/components/form';
import { hoursLabel } from '@/components/hours';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { Thumb } from '@/components/thumb';
import { Touchable } from '@/components/touchable';
import { colors, control, radius, useBrand } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { DeskPick } from '@/screens/desk';
import { addToPlan, tapOf } from '@/utils/add-to-plan';
import { categoryWords } from '@/utils/categories';
import { eventHref, placeHref } from '@/utils/entry';
import { formatDayDate, formatDayMonth, formatTime } from '@/utils/format';
import { people } from '@/utils/people';
import { useInPlan } from '@/utils/plan-tray';

import { faceOf, teaserFor, type FeedItem, type FeedPlace } from './event-card';

/** The quiet + at a row's end: into the plan and out again, the icon swap is the state (`addToPlan` brings the haptic and the toast). */
function PlanAdd({ item }: { item: FeedItem | FeedPlace }) {
  const brand = useBrand();
  const inPlan = useInPlan(item._id);
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={inPlan ? t('plan.remove') : t('plan.add')}
      accessibilityState={{ checked: inPlan }}
      onPress={(e) => {
        // The row around it is a link (an <a>): the + must not also open the event.
        e?.preventDefault?.();
        e?.stopPropagation?.();
        addToPlan(item._id, 'title' in item ? undefined : 'place', faceOf(item), tapOf(e));
      }}
      style={{ minWidth: control.md, minHeight: control.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full }}>
      <Swap id={inPlan ? 1 : 0}>
        <Icon name={inPlan ? 'inPlan' : 'addToPlan'} size="button" color={inPlan ? brand.selected : colors.secondaryLabel} />
      </Swap>
    </Touchable>
  );
}

/**
 * An event or a place as one row of the desk's list column (web, wide; the drawing of 2026-12-17): the square picture,
 * the name, one line (when · where · who of the crew is in; a place: its hours · what the deal gives), and at the end
 * the deal's mark or a quiet +. The row the pane shows is marked. A phone keeps the feed's cards (`FeedRow`, `PickCard`).
 * `when`: what the line says about the time: only the time under a day's own title (the timeline), day and time on a
 * mixed block, the date on a list beyond the day strip.
 */
export const CompactRow = memo(function CompactRow({
  item,
  age,
  tz,
  day,
  signal,
  when = 'day',
}: {
  item: FeedItem | FeedPlace;
  age: number | undefined;
  /** The region's time zone and where the picked day begins, for a place's hours (as on `FeedRow`). */
  tz?: string;
  day?: number;
  signal?: Names;
  when?: 'time' | 'day' | 'date';
}) {
  const pick = useContext(DeskPick);
  const event = 'startsAt' in item ? item : null;
  const tier = teaserFor(item.deal, age)?.firstTier;
  // Who has been there is no company for tonight: only those who have it on their radar are "mit".
  const crew = signal?.length && !signal.how ? t('feed.rowCrew', { who: people(signal) }) : null;
  // A moving clock, so "Offen bis 2" turns over on a row left on screen.
  const clock = useNow();
  const hours = event ? null : hoursLabel((item as FeedPlace).hours, clock, tz, day);
  const line = event
    ? [
        event.longUntil != null && event.runsUntil != null
          ? t('feed.until', { when: formatDayMonth(event.runsUntil) })
          : when === 'date'
            ? `${formatDayDate(event.startsAt)} · ${formatTime(event.startsAt)}`
            : when === 'time'
              ? stubOf(event).time
              : stubLine(event),
        event.place?.name,
        // Outside the viewer's age it says why (docs/tech/AGE.md).
        fitsAge(event, age) ? crew : t('feed.ageNoFit'),
      ]
    : [hours !== t('hours.unknown') && hours, tier?.perk ?? categoryWords(item.categories)[0], fitsAge(item, age) ? crew : t('feed.ageNoFit')];
  return (
    <ListRow
      href={event ? eventHref(event._id) : placeHref(item._id)}
      // A stock photo needs its credit, which nobody can read at this size: those get the brand art (as on `FeedRow`).
      leading={<Thumb image={item.noImage || item.credit?.license ? null : item.image} crop={item.crop} kind={event ? 'event' : 'place'} seed={item._id} categories={item.categories} />}
      title={event ? event.title : (item as FeedPlace).name}
      titleLines={1}
      subtitle={line.filter(Boolean).join(' · ')}
      selected={pick ? pick.id === item._id : undefined}
      accessory={null}
      trailing={tier ? <DealMark minGroupSize={tier.minGroupSize} /> : <PlanAdd item={item} />}
    />
  );
});
