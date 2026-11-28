import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, reviewBadge, Section, type BadgeSpec } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Appear, skeletonOut, slide, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, duration, ease, radius, space, touchTarget } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatLong, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { startOfDay, toYmd } from '@/utils/manage-dates';

import { ListSkeleton, Page, Thumb } from '../page';
import { addDays, cityDate, weekStartOf } from './program';
import { PickOne } from './shared';

type Row = FunctionReturnType<typeof api.manage.events>[number];
type Filter = 'live' | 'review' | 'draft' | 'past';

const FILTERS = (['live', 'review', 'draft', 'past'] as const).map((value) => ({ value, label: t(`manage.content.filter.${value}`) }));
const matches = (e: Row, filter: Filter) =>
  filter === 'review' ? !!e.review : filter === 'draft' ? e.status === 'draft' && !e.review : filter === 'live' ? e.status === 'published' && !e.review : true;

// Device-local days, like the forms' date fields (src/utils/manage-dates.ts).
const weekdayFmt = new Intl.DateTimeFormat(i18n.locale, { weekday: 'short' });
const dateFmt = new Intl.DateTimeFormat(i18n.locale, { day: 'numeric', month: 'short' });
const longDayFmt = new Intl.DateTimeFormat(i18n.locale, { weekday: 'long', day: 'numeric', month: 'long' });
// How far a sideways swipe on the week has to travel to count.
const SWIPE = touchTarget * 1.5;

/** One event: picture (or its brand art), when and where above the title, state badges. `trailing` sits before the chevron. */
function EventRow({ e, index, withDate, onPress, trailing }: { e: Row; index: number; withDate?: boolean; onPress: () => void; trailing?: ReactNode }) {
  const badges = [reviewBadge(e.review, e.status), e.seriesId ? { label: t('manage.content.repeatMark'), tone: 'muted' as const } : undefined].filter((b): b is BadgeSpec => !!b);
  return (
    <StaggerIn index={index}>
      <ListRow
        leading={<Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} />}
        meta={[withDate ? formatLong(e.startsAt) : formatTime(e.startsAt), e.placeName].filter(Boolean).join(' · ')}
        title={e.title}
        badges={badges}
        onPress={onPress}
        trailing={trailing}
      />
    </StaggerIn>
  );
}

/** Loading state shaped like the page: the filter and week card, then rows with a picture. */
function ProgramSkeleton({ rowsOnly }: { rowsOnly?: boolean }) {
  return (
    <Animated.View exiting={skeletonOut} style={{ gap: space.xl }}>
      {rowsOnly ? null : <Skeleton height={touchTarget * 4} />}
      <ListSkeleton rows={3} />
    </Animated.View>
  );
}

/** "Programm": the venue's week at a glance. Tap a day for its events, a free day for a new event on that date. */
export function ManageEvents({ org }: { org: string }) {
  const router = useRouter();
  // Fixed per mount so the subscriptions aren't recreated every render.
  const [now] = useState(() => Date.now());
  const today = startOfDay(now);
  const [week, setWeek] = useState(() => weekStartOf(now));
  const [day, setDay] = useState(today);
  const [filter, setFilter] = useState<Filter>();
  const touchX = useRef(0);
  const skip = useMutation(api.series.skip);
  const unskip = useMutation(api.series.unskip);
  const { error, run } = useRun();

  const upcoming = useQuery(api.manage.events, { organizerId: org, scope: 'upcoming', now });
  // Past events only when they are looked at: an earlier week, or the "Vergangene" filter. Once loaded they are kept,
  // so a trip to a later week and back doesn't blink to the skeleton or drop the week's dots.
  const needPast = filter === 'past' || week < today;
  const past = useKept(useQuery(api.manage.events, needPast ? { organizerId: org, scope: 'past', now } : 'skip'), org);
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href);

  if (!upcoming) {
    return (
      <Page title={t('manage.content.program')}>
        <ProgramSkeleton />
      </Page>
    );
  }

  // shortcut: the queries cap at 100 upcoming / 50 past events, so weeks beyond that look free; page the queries by week when a venue gets there.
  const all = [...(past ?? []), ...upcoming];
  const onDay = (ms: number) => all.filter((e) => toYmd(e.startsAt) === toYmd(ms)).sort((a, b) => a.startsAt - b.startsAt);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const dayEvents = onDay(day);
  const move = (weeks: number) => {
    haptic.select();
    setWeek(addDays(week, 7 * weeks));
    setDay(addDays(day, 7 * weeks));
  };
  const toToday = () => {
    setWeek(weekStartOf(now));
    setDay(today);
  };
  const newOn = (ms: number) => go(`event/new?date=${toYmd(ms)}`);
  const flat = filter === 'past' ? past : upcoming.filter((e) => filter && matches(e, filter));

  /** Series dates can be left out right here (convex/series.ts skip / unskip). */
  const skipAction = (e: Row) => {
    if (!e.seriesId || e.startsAt <= now || e.review) return undefined;
    const date = { organizerId: org, seriesId: e.seriesId, date: e.occurrence ?? cityDate(e.startsAt) };
    if (e.status === 'cancelled') return <Button variant="tonal" label={t('manage.content.unskip')} onPress={() => run(() => unskip(date), t('manage.content.unskipped'))} />;
    if (e.status !== 'published') return undefined;
    return (
      <Button
        variant="tonal"
        label={t('manage.content.skip')}
        onPress={() => confirm({ title: t('manage.content.skipConfirm'), action: t('manage.content.skip'), onConfirm: () => run(() => skip(date), t('manage.content.skipped')) })}
      />
    );
  };

  return (
    <Page title={t('manage.content.program')}>
      <Section>
        <PickOne options={FILTERS} value={filter} onChange={setFilter} />
        {filter ? null : (
          <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, paddingTop: space.sm }}>
            {/* The theme has one chevron: mirrored for "back". On a wrapper, because Touchable owns its own transform. */}
            <View style={{ transform: [{ scaleX: -1 }] }}>
              <IconButton variant="plain" icon="chevron" iconSize="body" label={t('manage.content.prevWeek')} onPress={() => move(-1)} />
            </View>
            <Swap id={week} style={{ flex: 1 }}>
              <ThemedText variant="headline" accessibilityLiveRegion="polite" style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>
                {`${dateFmt.format(week)} – ${dateFmt.format(days[6])}`}
              </ThemedText>
            </Swap>
            <IconButton variant="plain" icon="chevron" iconSize="body" label={t('manage.content.nextWeek')} onPress={() => move(1)} />
          </Appear>
        )}
        {filter ? null : (
          <Appear>
            <View
              // A sideways swipe moves by a week; the arrows above do the same for everyone else.
              onTouchStart={(e) => {
                touchX.current = e.nativeEvent.pageX;
              }}
              onTouchEnd={(e) => {
                const dx = e.nativeEvent.pageX - touchX.current;
                if (Math.abs(dx) > SWIPE) move(dx < 0 ? 1 : -1);
              }}
              style={{ padding: space.sm }}>
              {/* Another week: its days crossfade in place, nothing slides (MOTION.md §3). */}
              <Swap id={week} style={{ flexDirection: 'row', gap: space.xxs }}>
                {days.map((ms) => {
                  const count = onDay(ms).length;
                  const selected = ms === day;
                  const free = count === 0 && ms >= today;
                  return (
                    <Touchable
                      key={ms}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${longDayFmt.format(ms)}, ${t(count === 0 ? 'manage.content.dayFree' : 'manage.content.dayCount', { count })}`}
                      accessibilityHint={free ? t('manage.content.dayFreeHint') : undefined}
                      onPress={() => {
                        // A second tap on a free day opens the form for that date.
                        if (selected && free) return newOn(ms)();
                        haptic.select();
                        setDay(ms);
                      }}
                      style={{ flex: 1, minHeight: touchTarget, alignItems: 'center', gap: space.xxs, paddingVertical: space.sm }}>
                      {/* Select: the picked day's fill fades in, the last one's out. Opacity only, so it stays under Reduce Motion. */}
                      <Animated.View
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          left: 0,
                          right: 0,
                          borderRadius: radius.md,
                          borderCurve: 'continuous',
                          backgroundColor: colors.fill,
                          opacity: selected ? 1 : 0,
                          transitionProperty: 'opacity',
                          transitionDuration: duration.small,
                          transitionTimingFunction: ease.cssOut,
                        }}
                      />
                      <ThemedText variant="caption" tone="secondaryLabel">
                        {weekdayFmt.format(ms)}
                      </ThemedText>
                      <ThemedText variant="headline" tone={ms === today ? 'accent' : 'label'} style={{ fontVariant: ['tabular-nums'] }}>
                        {new Date(ms).getDate()}
                      </ThemedText>
                      <View style={{ width: space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: count > 0 ? colors.label : 'transparent' }} />
                    </Touchable>
                  );
                })}
              </Swap>
            </View>
          </Appear>
        )}
        {!filter && week !== weekStartOf(now) ? (
          <Appear style={{ padding: space.md }}>
            <Button variant="tonal" icon="calendar" label={t('manage.content.thisWeek')} onPress={toToday} />
          </Appear>
        ) : null}
      </Section>

      {/* Skipping a date is the list's only action: its error sits right above the rows. */}
      <StatusLine text={error} error />

      {/* Another day or filter: the list crossfades to the new one and its first rows arrive (MOTION.md §3).
          The week card above folds away under a filter: the list and the rows below it glide to their place. */}
      <Animated.View layout={slide}>
        <Swap id={filter ?? day}>
          {filter ? (
            !flat ? (
              <ProgramSkeleton rowsOnly />
            ) : flat.length === 0 ? (
              <Message icon="calendar" title={t(`manage.content.filterEmpty.${filter}`)} action={{ label: t('manage.content.showAll'), onPress: () => setFilter(undefined) }} />
            ) : (
              <Section title={t(`manage.content.filter.${filter}`)}>
                {flat.map((e, i) => (
                  <EventRow
                    key={e._id}
                    e={e}
                    index={i}
                    withDate
                    onPress={go(`event/${e._id}`)}
                    trailing={filter === 'past' ? <Button variant="tonal" icon="copy" label={t('manage.content.duplicate')} onPress={go(`event/new?from=${e._id}`)} /> : skipAction(e)}
                  />
                ))}
              </Section>
            )
          ) : day < today && past === undefined ? (
            <ProgramSkeleton rowsOnly />
          ) : dayEvents.length > 0 ? (
            <Section title={longDayFmt.format(day)}>
              {dayEvents.map((e, i) => (
                <EventRow key={e._id} e={e} index={i} onPress={go(`event/${e._id}`)} trailing={skipAction(e)} />
              ))}
              {day >= today ? <ListRow icon="add" title={t('manage.content.addOnDay')} onPress={newOn(day)} /> : null}
            </Section>
          ) : upcoming.length === 0 && day >= today ? (
            // Nothing planned at all: the first step, not an empty day.
            <Message icon="calendar" title={t('manage.content.noUpcoming')} body={t('manage.content.programEmpty')} action={{ label: t('manage.content.newEvent'), onPress: newOn(day) }} />
          ) : day >= today ? (
            <Section title={longDayFmt.format(day)}>
              <ListRow icon="add" title={t('manage.content.dayFreeAdd')} subtitle={t('manage.content.dayFreeSub')} onPress={newOn(day)} />
            </Section>
          ) : (
            <Message icon="history" title={longDayFmt.format(day)} body={t('manage.content.dayPast')} action={{ label: t('manage.content.thisWeek'), onPress: toToday }} />
          )}
        </Swap>
      </Animated.View>

      <Animated.View layout={slide}>
        <Section>
          <ListRow icon="add" title={t('manage.content.newEvent')} onPress={go('event/new')} />
          <ListRow icon="repeat" title={t('manage.content.series')} subtitle={t('manage.content.seriesHint')} onPress={go('series')} />
        </Section>
      </Animated.View>
    </Page>
  );
}
