// Programm's week: at the desk a calendar of seven columns (mock-up admin-rework-4.html), on a phone the picked day with
// its events as summary cards (admin-rework.html). Thin days are flagged, what the sources found is dashed on its day.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { memo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { CITY_TZ, fromWallClock } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { IconButton } from '@/components/icon-button';
import { Appear, slide, Swap } from '@/components/motion';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColors, colors, control, lightColors, manageLayout, radius, space, touchTarget, unfitOpacity, useBrand } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { countText, formatDay, formatDayDate, formatDayMonth, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import { Actions, ListSkeleton, Stub, Thumb } from '../../page';
import { useRowAction } from '../actions';
import { dots, StaggerRow } from '../panes';
import { atDay, dayIndex, density, weekStart } from './week';

type Data = FunctionReturnType<typeof api.program.week>;
type Day = Data['days'][number];
type Summary = Day['events'][number];
/** The filters of the page, as far as a week's card can answer them. */
export type WeekFilter = { review: boolean; noImage: boolean; status?: string; organizerId?: string };

const p = (key: string, options?: Record<string, unknown>) => t(`manage.program.${key}`, options);
// Events in a column of the calendar before "+ n weitere".
const SHOWN = 8;
// A day counts as full from this many live events on, however quiet the rest of the week is.
const FULL = 6;

const keeps = (f: WeekFilter) => (e: Summary) =>
  (!f.review || e.review === 'pending') && (!f.noImage || e.missing.includes('picture')) && (!f.status || e.status === f.status) && (!f.organizerId || e.organizerId === f.organizerId);

/** What is wrong with an event, in words: its state, then what it lacks. Empty when it is live and complete. */
function wrong(e: Summary) {
  const others = e.missing.filter((m) => m !== 'place' && m !== 'picture').length;
  return dots(
    e.review === 'pending' ? p('word.waiting') : e.review === 'rejected' ? t('manage.shell.rejected') : e.status !== 'published' && t(`manage.admin.status.${e.status}`),
    e.missing.includes('picture') && p('word.noPicture'),
    others > 0 && p('word.missing', { count: others }),
  );
}

/**
 * One event as a summary: when, what, where, its picture and what is wrong. A suggestion is dashed and carries its one step.
 * Memoized, and its callbacks take the id: picking a card re-renders that card and the one before, not the week.
 */
const EventCard = memo(function EventCard({ e, selected, onOpen, onAccept }: { e: Summary; selected: boolean; onOpen: (id: string) => void; onAccept: (id: string) => void }) {
  const open = () => onOpen(e._id);
  const where = e.placeName ?? p('word.noPlace');
  const line = dots(where, e.suggestion && `${p('found')} ${e.source}`);
  const problems = wrong(e);
  return (
    <View
      style={{
        gap: space.sm,
        padding: space.md,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        borderWidth: 1,
        borderStyle: e.suggestion ? 'dashed' : 'solid',
        borderColor: selected ? colors.label : e.suggestion ? colors.tertiaryLabel : colors.separator,
        backgroundColor: e.suggestion ? 'transparent' : colors.surface,
      }}>
      <Touchable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={dots(formatTime(e.startsAt), e.title, where, problems)}
        onPress={open}
        style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Stub time={e.startsAt} />
        <View style={{ flex: 1, gap: space.xxs }}>
          <ThemedText variant="label" numberOfLines={1}>
            {e.title}
          </ThemedText>
          <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
            {line}
          </ThemedText>
          {problems ? (
            <ThemedText variant="caption" numberOfLines={1}>
              {problems}
            </ThemedText>
          ) : null}
        </View>
        {/* A suggestion without a picture shows none: "Bild fehlt" says it, brand art would look like one. */}
        {e.suggestion && !e.image ? null : <Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} />}
      </Touchable>
      {e.suggestion ? (
        <Actions>
          {/* With gaps, looking at it comes first: its page names them and asks before it goes live. */}
          {e.missing.length ? (
            <Button variant="tonal" label={p('look')} onPress={open} />
          ) : (
            <Button variant="tonal" icon="check" label={t('common.apply')} onPress={() => onAccept(e._id)} />
          )}
        </Actions>
      ) : null}
    </View>
  );
});

/**
 * A day: its date, how many events guests see, how full that is beside the week, then its cards, suggestions and
 * "+ Event", which opens the quick form as its own page. Memoized: a day re-renders when its own data or pick changes.
 */
const DayBlock = memo(function DayBlock({
  day,
  date,
  weekday,
  fill,
  ahead,
  filter,
  selected,
  onOpen,
  onAccept,
  onAdd,
}: {
  day: Day;
  /** "Fr., 4.12." and "Freitag". */
  date: string;
  weekday: string;
  /** How full the day is beside the week, 0 … 1. */
  fill: number;
  /** The day is not over yet: it can be thin and take a new event. */
  ahead: boolean;
  filter: WeekFilter;
  /** The picked event, when it is one of this day's. */
  selected?: string;
  onOpen: (id: string) => void;
  onAccept: (id: string) => void;
  onAdd: (day: number) => void;
}) {
  const shown = day.events.filter(keeps(filter));
  const events = shown.filter((e) => !e.suggestion);
  const suggestions = shown.filter((e) => e.suggestion);
  const card = (e: Summary, i: number) => (
    <StaggerRow key={e._id} index={i}>
      <EventCard e={e} selected={e._id === selected} onOpen={onOpen} onAccept={onAccept} />
    </StaggerRow>
  );
  const cards = { gap: space.sm } as const;
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <ThemedText variant="headline" accessibilityRole="header" aria-level={2}>
          {date}
        </ThemedText>
        <ThemedText variant="caption" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
          {p('live', { count: day.count })}
        </ThemedText>
        {/* The count beside it says the same in a number. */}
        <View aria-hidden style={{ flex: 1, height: space.xs, borderRadius: radius.full, overflow: 'hidden', backgroundColor: colors.fill }}>
          <View style={{ width: `${Math.round(fill * 100)}%`, height: '100%', backgroundColor: colors.label }} />
        </View>
        {day.thin && ahead ? <Badge label={p('thin')} light="wait" /> : null}
      </View>
      {events.length > 0 ? (
        <View style={cards}>{events.map(card)}</View>
      ) : suggestions.length === 0 ? (
        <ThemedText variant="subhead" tone="secondaryLabel">
          {p(day.events.length ? 'dayFiltered' : 'dayEmpty')}
        </ThemedText>
      ) : null}
      {suggestions.length > 0 ? (
        <>
          <ThemedText variant="caption" tone="secondaryLabel">
            {p('suggestions', { day: weekday })}
          </ThemedText>
          <View style={cards}>{suggestions.map(card)}</View>
        </>
      ) : null}
      {ahead ? (
        <Actions>
          <Button variant="tonal" icon="add" label={p('addOn', { day: weekday })} onPress={() => onAdd(day.from)} />
        </Actions>
      ) : null}
    </View>
  );
});

/** One event in a column: its picture, when and what; what is wrong with it in words, a waiting one on yellow, a find dashed. */
const Cell = memo(function Cell({ e, selected, onOpen }: { e: Summary; selected: boolean; onOpen: (id: string) => void }) {
  const waits = e.review === 'pending' && !e.suggestion;
  const problems = wrong(e);
  const where = e.placeName ?? p('word.noPlace');
  return (
    <OnSoft.Provider value={waits}>
      <Touchable
        row
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={dots(formatTime(e.startsAt), e.title, where, e.suggestion && p('found'), problems)}
        onPress={() => onOpen(e._id)}
        style={{
          flexDirection: 'row',
          gap: space.sm,
          padding: space.xs,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          borderWidth: 1,
          borderStyle: e.suggestion ? 'dashed' : 'solid',
          borderColor: selected ? colors.label : e.suggestion ? colors.tertiaryLabel : 'transparent',
          backgroundColor: waits ? lightColors.wait : e.suggestion ? 'transparent' : colors.surface,
        }}>
        <Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} small />
        <View style={{ flex: 1, minWidth: 0 }}>
          <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
            {dots(formatTime(e.startsAt), where)}
          </ThemedText>
          <ThemedText variant="captionStrong" numberOfLines={2}>
            {e.title}
          </ThemedText>
          {problems ? (
            <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
              {problems}
            </ThemedText>
          ) : null}
        </View>
      </Touchable>
    </OnSoft.Provider>
  );
});

/** A day of the calendar: its name and count, its events, the finds, "+ Event". A thin day still ahead is marked in yellow. */
const Column = memo(function Column({ day, today, ahead, filter, selected, onOpen, onAdd }: { day: Day; today: boolean; ahead: boolean; filter: WeekFilter; selected?: string; onOpen: (id: string) => void; onAdd: (day: number) => void }) {
  const brand = useBrand();
  const [all, setAll] = useState(false);
  const mine = day.events.filter(keeps(filter));
  // Finds last, under what is already there.
  const events = [...mine.filter((e) => !e.suggestion), ...mine.filter((e) => e.suggestion)];
  const cut = !all && events.length > SHOWN ? SHOWN - 1 : events.length;
  const thin = day.thin && ahead;
  return (
    <View style={{ flex: 1, minWidth: manageLayout.day, gap: space.xs, opacity: ahead ? 1 : unfitOpacity }}>
      <View style={{ minHeight: control.lg, gap: space.xxs, paddingTop: space.sm, borderTopWidth: space.xs, borderTopColor: thin ? categoryColors.yellow.strong : today ? brand.selected : colors.separator }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.xs }}>
          <ThemedText variant="headline" accessibilityRole="header" aria-level={2}>
            {today ? t('manage.today.today') : formatDay(day.from)}
          </ThemedText>
          {thin ? <Badge label={p('thin')} light="wait" /> : null}
        </View>
        <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
          {dots(formatDayMonth(day.from), p('live', { count: day.count }))}
        </ThemedText>
      </View>
      {events.slice(0, cut).map((e, i) => (
        <StaggerRow key={e._id} index={i}>
          <Cell e={e} selected={e._id === selected} onOpen={onOpen} />
        </StaggerRow>
      ))}
      {cut < events.length ? <Button variant="plain" label={p('more', { count: events.length - cut })} onPress={() => setAll(true)} /> : null}
      {ahead ? <Button variant="plain" icon="add" label={p('event')} accessibilityLabel={p('addOn', { day: formatDay(day.from, 'long') })} onPress={() => onAdd(day.from)} /> : null}
    </View>
  );
});

/**
 * The week of the city: a switcher (past weeks too), a line that says how the week stands, then its days. Phone: the
 * days as chips with their counts and the picked day under them. Desk: the calendar; beside a picked event it scrolls sideways.
 */
export function Week({ wide, filter, selected, onOpen, day }: { wide: boolean; filter: WeekFilter; selected?: string; onOpen: (id: string) => void; /** `YYYY-MM-DD`: open on this day (a link from Zahlen). */ day?: string }) {
  const { slug } = useCity();
  const router = useRouter();
  // One for the week, not one per card.
  const run = useRowAction();
  const reviewItem = useMutation(api.admin.reviewItem);
  // shortcut: the week is cut in the launch city's time zone until the answer names the city's own; send the city's zone with `useCity` when a second zone is listed.
  const tz = CITY_TZ;
  const now = useNow();
  const current = weekStart(now, tz);
  // Noon of the linked day: safely inside it in the city's zone.
  const [focus] = useState(() => {
    const [y, m, dd] = /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') ? day!.split('-').map(Number) : [];
    return y ? fromWallClock(y, m, dd, 12, tz) : undefined;
  });
  const [from, setFrom] = useState(focus === undefined ? current : weekStart(focus, tz));
  const [picked, setPicked] = useState<number>();
  // Another week keeps the last one's days on screen until its own are in.
  const data = useKept(useQuery(api.program.week, { citySlug: slug, from }), slug);
  if (!data) return <ListSkeleton rows={4} />;

  const days = data.days;
  const start = days[0].from;
  const end = atDay(days[6].from, 1, data.timezone);
  const index = picked ?? dayIndex(days, focus !== undefined && focus >= start && focus < end ? focus : now, end);
  const counts = days.map((d) => d.count);
  const thin = days.filter((d, i) => d.thin && (days[i + 1]?.from ?? end) > now).map((d) => formatDay(d.from, 'long'));
  const move = (weeks: number) => {
    haptic.select();
    setFrom(atDay(from, 7 * weeks, tz));
  };
  const accept = (id: string) => void run(() => reviewItem({ kind: 'event', id, approve: true }), p('accepted'));
  // The quick form is a page of its own, on that day's usual evening; a day already past 20:00 keeps the form's own start.
  const add = (dayFrom: number) => {
    const evening = atDay(dayFrom, 0, data.timezone, 20);
    router.push(`/manage/admin/event/new${evening > now ? `?start=${evening}` : ''}` as Href);
  };
  const block = (day: Day) => (
    <DayBlock
      key={day.date}
      day={day}
      date={formatDayDate(day.from)}
      weekday={formatDay(day.from, 'long')}
      fill={density(day.count, counts, FULL)}
      ahead={atDay(day.from, 1, data.timezone) > now}
      filter={filter}
      selected={day.events.some((e) => e._id === selected) ? selected : undefined}
      onOpen={onOpen}
      onAccept={accept}
      onAdd={add}
    />
  );

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          {/* The theme has one chevron: mirrored for "back". On a wrapper, because Touchable owns its own transform. */}
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <IconButton variant="plain" icon="chevron" iconSize="body" label={t('manage.content.prevWeek')} onPress={() => move(-1)} />
          </View>
          <Swap id={start} style={{ flex: 1 }}>
            <ThemedText variant="headline" accessibilityLiveRegion="polite" style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>
              {`${formatDayMonth(start)}–${formatDayMonth(days[6].from)}`}
            </ThemedText>
          </Swap>
          <IconButton variant="plain" icon="chevron" iconSize="body" label={t('manage.content.nextWeek')} onPress={() => move(1)} />
        </View>
        <Swap id={`${start} ${thin.join()}`}>
          <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
            {dots(start === current ? p('thisWeek') : p('weekOf', { date: formatDayMonth(start) }), p('live', { count: counts.reduce((a, b) => a + b, 0) }), thin.length > 0 && p('thinDays', { count: thin.length, days: thin.join(', ') }))}
          </ThemedText>
        </Swap>
        {from !== current ? (
          <Appear style={{ alignItems: 'center' }}>
            <Button
              variant="plain"
              icon="calendar"
              label={t('manage.content.thisWeek')}
              onPress={() => {
                setFrom(current);
                setPicked(undefined);
              }}
            />
          </Appear>
        ) : null}
      </View>

      {/* The line above can grow a row: the days glide to their place. */}
      <Animated.View layout={slide} style={{ gap: space.xl }}>
        {wide ? (
          <Swap id={start}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, gap: space.md }}>
              {days.map((d) => {
                const over = atDay(d.from, 1, data.timezone);
                return <Column key={d.date} day={d} today={d.from <= now && now < over} ahead={over > now} filter={filter} selected={d.events.some((e) => e._id === selected) ? selected : undefined} onOpen={onOpen} onAdd={add} />;
              })}
            </ScrollView>
          </Swap>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
              {days.map((d, i) => (
                <Chip key={d.date} label={`${formatDay(d.from)} ${countText(d.count)}`} selected={i === index} onPress={() => setPicked(i)} />
              ))}
            </ScrollView>
            <Swap id={days[index].date}>{block(days[index])}</Swap>
          </>
        )}
      </Animated.View>
    </View>
  );
}
