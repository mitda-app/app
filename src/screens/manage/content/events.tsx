import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { CITY_TZ, localDate, MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ListRow, reviewBadge, Section, type BadgeSpec } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { MenuPill } from '@/components/menu-pill';
import { Appear, skeletonOut, slide, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { duration, ease, radius, space, touchTarget, useBrand } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDay, formatDayLong, formatDayMonth, formatLong, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { startOfDay, toYmd } from '@/utils/manage-dates';

import { AddRow, Hero, ListSkeleton, Page, Thumb, ThumbIcon } from '../page';
import { addDays, weekStartOf } from './program';
import { SkipButton } from './shared';

type Row = FunctionReturnType<typeof api.manage.events>[number];
type Filter = 'live' | 'review' | 'draft' | 'past';

const FILTER_MENU = [{ options: [{ value: 'all', label: t('manage.content.filterAll') }, ...(['live', 'review', 'draft', 'past'] as const).map((value) => ({ value, label: t(`manage.content.filter.${value}`) }))] }];
const matches = (e: Row, filter: Filter) =>
  filter === 'review' ? !!e.review : filter === 'draft' ? e.status === 'draft' && !e.review : filter === 'live' ? e.status === 'published' && !e.review : true;

// A tab root's title is a sentence (docs/design/README.md, 2026-12-07 decision 9).
const TITLE = `${t('manage.content.program')}.`;

// How far a sideways swipe on the week has to travel to count.
const SWIPE = touchTarget * 1.5;

/** One event: picture (or its brand art), when and where above the title, state badges. `trailing` sits before the chevron. */
function EventRow({ e, index, withDate, onPress, trailing }: { e: Row; index: number; withDate?: boolean; onPress: () => void; trailing?: ReactNode }) {
  const badges = [reviewBadge(e.review, e.status, true, e.publishAt), e.tickets && e.status === 'published' ? { label: t(e.tickets === 'door' ? 'feed.doorOnly' : e.isFree ? 'feed.full' : 'feed.soldOut'), tone: 'alert' as const } : undefined, e.seriesId ? { label: t('manage.content.repeatMark'), tone: 'muted' as const } : undefined].filter((b): b is BadgeSpec => !!b);
  return (
    <StaggerIn index={index}>
      <ListRow
        leading={<Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} />}
        meta={[withDate ? formatLong(e.startsAt) : formatTime(e.startsAt), e.placeName].filter(Boolean).join(' · ')}
        title={e.title}
        badges={badges}
        // It opens something, and "Fällt aus" sits inside it: a button in a button is no HTML.
        accessibilityRole="link"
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
      {rowsOnly ? null : <Skeleton height={touchTarget * 4} corner={radius.xl} />}
      <ListSkeleton rows={3} />
    </Animated.View>
  );
}

/** "Programm": the venue's week at a glance. Tap a day for its events, a free day for a new event on that date. */
export function ManageEvents({ org, top }: { org: string; /** Under the title: Programm's two halves (../guided/deals.tsx `ProgramTabs`). */ top?: ReactNode }) {
  const router = useRouter();
  const brand = useBrand();
  // The clock moves on with the open page: the queries in quarter hours (their last answers stay meanwhile), a series
  // date's skip by the minute.
  const clock = useNow(MIN);
  const now = queryClock(clock, 15 * MIN);
  const today = startOfDay(now);
  const [week, setWeek] = useState(() => weekStartOf(now));
  const [day, setDay] = useState(today);
  const [filter, setFilter] = useState<Filter>();
  const { error, run } = useRun();

  const upcoming = useKept(useQuery(api.manage.events, { organizerId: org, scope: 'upcoming', now }), org);
  // Past events only when they are looked at: an earlier week, or the "Vergangene" filter. Once loaded they are kept,
  // so a trip to a later week and back doesn't blink to the skeleton or drop the week's dots.
  const needPast = filter === 'past' || week < today;
  const past = useKept(useQuery(api.manage.events, needPast ? { organizerId: org, scope: 'past', now } : 'skip'), org);
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href);

  const move = (weeks: number) => {
    haptic.select();
    setWeek(addDays(week, 7 * weeks));
    setDay(addDays(day, 7 * weeks));
  };
  // Above the early return: a hook.
  const swipe = usePanGesture({
    // Sideways only, like the site's stickers (site/picks.tsx): a vertical drag stays the page's scroll.
    activeOffsetX: [-space.md, space.md],
    failOffsetY: [-space.md, space.md],
    runOnJS: true,
    onDeactivate: (e) => {
      if (Math.abs(e.translationX) > SWIPE) move(e.translationX < 0 ? 1 : -1);
    },
  });
  if (!upcoming) {
    return (
      <Page title="">
        <Hero title={TITLE} />
        {top}
        <ProgramSkeleton />
      </Page>
    );
  }

  // shortcut: the queries cap at 100 upcoming / 50 past events, so weeks beyond that look free; page the queries by week when a venue gets there.
  // Grouped once by day, so the week's eight lookups don't each filter and sort every event.
  const byDay = new Map<string, Row[]>();
  for (const e of [...(past ?? []), ...upcoming].sort((a, b) => a.startsAt - b.startsAt)) {
    const key = toYmd(e.startsAt);
    const list = byDay.get(key);
    if (list) list.push(e);
    else byDay.set(key, [e]);
  }
  const onDay = (ms: number) => byDay.get(toYmd(ms)) ?? [];
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const dayEvents = onDay(day);
  const toToday = () => {
    setWeek(weekStartOf(now));
    setDay(today);
  };
  const newOn = (ms: number) => go(`event/new?date=${toYmd(ms)}`);
  // The line under the title: this week (the real one, whichever week is shown) and what we still look at.
  const thisWeek = weekStartOf(now);
  const inWeek = upcoming.filter((e) => e.startsAt < addDays(thisWeek, 7)).length;
  const inReview = upcoming.filter((e) => e.review === 'pending').length;
  const line = [t('manage.content.line.week', { count: inWeek }), inReview > 0 ? t('manage.content.line.review', { count: inReview }) : null].filter(Boolean).join(' · ');
  const flat = filter === 'past' ? past : upcoming.filter((e) => filter && matches(e, filter));

  /** Series dates can be left out right here (convex/series.ts skip / unskip). */
  const skipAction = (e: Row) => {
    if (!e.seriesId || e.startsAt <= clock || e.review || (e.status !== 'cancelled' && e.status !== 'published')) return undefined;
    const date = { organizerId: org, seriesId: e.seriesId, date: e.occurrence ?? localDate(e.startsAt, CITY_TZ) };
    return <SkipButton date={date} skipped={e.status === 'cancelled'} run={run} />;
  };

  return (
    <Page title="">
      <Hero title={TITLE} line={line} />
      {top}
      {/* The list's one filter: a menu pill, as everywhere in the dashboard. */}
      <View style={{ alignItems: 'flex-start' }}>
        <MenuPill
          label={t(filter ? `manage.content.filter.${filter}` : 'manage.content.filterAll')}
          active={!!filter}
          sections={FILTER_MENU}
          selected={[filter ?? 'all']}
          onSelect={(v) => setFilter(v === 'all' ? undefined : (v as Filter))}
        />
      </View>
      <Section>
        {filter ? null : (
          <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, paddingTop: space.sm }}>
            {/* The theme has one chevron: mirrored for "back". On a wrapper, because Touchable owns its own transform. */}
            <View style={{ transform: [{ scaleX: -1 }] }}>
              <IconButton variant="plain" icon="chevron" iconSize="body" label={t('manage.content.prevWeek')} onPress={() => move(-1)} />
            </View>
            <Swap id={week} style={{ flex: 1 }}>
              <ThemedText variant="headline" accessibilityLiveRegion="polite" style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>
                {`${formatDayMonth(week)}–${formatDayMonth(days[6])}`}
              </ThemedText>
            </Swap>
            <IconButton variant="plain" icon="chevron" iconSize="body" label={t('manage.content.nextWeek')} onPress={() => move(1)} />
          </Appear>
        )}
        {filter ? null : (
          <Appear>
            {/* A sideways swipe moves by a week; the arrows above do the same for everyone else. */}
            <GestureDetector gesture={swipe} touchAction="pan-y">
              <View style={{ padding: space.sm }}>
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
                        accessibilityLabel={`${formatDayLong(ms)}, ${t(count === 0 ? 'manage.content.dayFree' : 'manage.content.dayCount', { count })}`}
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
                            backgroundColor: brand.selected,
                            opacity: selected ? 1 : 0,
                            transitionProperty: 'opacity',
                            transitionDuration: duration.small,
                            transitionTimingFunction: ease.cssOut,
                          }}
                        />
                        <ThemedText variant="caption" tone="secondaryLabel" style={selected ? { color: brand.onSelected } : undefined}>
                          {formatDay(ms)}
                        </ThemedText>
                        <ThemedText variant="headline" tone={ms === today ? 'accent' : 'label'} style={[{ fontVariant: ['tabular-nums'] }, selected ? { color: brand.onSelected } : null]}>
                          {new Date(ms).getDate()}
                        </ThemedText>
                        <View style={{ width: space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: count === 0 ? 'transparent' : selected ? brand.onSelected : brand.deal }} />
                      </Touchable>
                    );
                  })}
                </Swap>
              </View>
            </GestureDetector>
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
            <Section title={formatDayLong(day)}>
              {dayEvents.map((e, i) => (
                <EventRow key={e._id} e={e} index={i} onPress={go(`event/${e._id}`)} trailing={skipAction(e)} />
              ))}
              {day >= today ? <AddRow label={t('manage.content.addOnDay')} onPress={newOn(day)} /> : null}
            </Section>
          ) : upcoming.length === 0 && day >= today ? (
            // Nothing planned at all: the first step, not an empty day.
            <Message icon="cheering-blob" title={t('manage.content.noUpcoming')} body={t('manage.content.programEmpty')} action={{ label: t('manage.content.dayFreeAdd'), onPress: newOn(day), variant: 'filled' }} />
          ) : day >= today ? (
            // A free day: the dashboard's one empty state, a friend, a line and the one action.
            <Message icon="calm-blob" title={t('manage.content.dayFreeTitle')} body={t('manage.content.dayFreeSub')} action={{ label: t('manage.content.dayFreeAdd'), onPress: newOn(day), variant: 'filled' }} />
          ) : (
            <Message icon="history" title={formatDayLong(day)} body={t('manage.content.dayPast')} action={{ label: t('manage.content.thisWeek'), onPress: toToday }} />
          )}
        </Swap>
      </Animated.View>

      <Animated.View layout={slide}>
        <Section>
          {/* A new event is the bar's "+" (`VenueMenu`), on every tab. */}
          <ListRow leading={<ThumbIcon icon="repeat" family="orange" />} title={t('manage.content.series')} subtitle={t('manage.content.seriesHint')} onPress={go('series')} />
          <ListRow leading={<ThumbIcon icon="trash" />} title={t('bin.title')} subtitle={t('bin.rowHint')} onPress={go('bin')} />
        </Section>
      </Animated.View>
    </Page>
  );
}
