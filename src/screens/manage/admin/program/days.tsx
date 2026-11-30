// Programm's week (docs/design/mockups/admin-rework.html, sections 2 and 3): the days in rows with their events as
// summary cards, thin days flagged, what the sources found as dashed suggestions on their day.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { CITY_TZ, fromWallClock } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { IconButton } from '@/components/icon-button';
import { Appear, slide, Swap } from '@/components/motion';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { i18n, t } from '@/i18n';
import { formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import { Actions, ListSkeleton, Stub, Thumb } from '../../page';
import { useRowAction } from '../actions';
import { dots } from '../panes';
import { QuickEvent } from '../quick-event';
import { atDay, dayIndex, density, weekStart } from './week';

type Data = FunctionReturnType<typeof api.program.week>;
type Day = Data['days'][number];
type Summary = Day['events'][number];
/** The filters of the page, as far as a week's card can answer them. */
export type WeekFilter = { review: boolean; noImage: boolean; status?: string; organizerId?: string };
/** `'pick'`: "+ Neu" asked for an event, on the day that is picked; a number: the day whose own button was tapped. */
export type Adding = number | 'pick' | undefined;

const p = (key: string, options?: Record<string, unknown>) => t(`manage.program.${key}`, options);
// Cards of one day on the desk before "+ n weitere".
const SHOWN = 6;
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

/** One event as a summary: when, what, where, its picture and what is wrong. A suggestion is dashed and carries its one step. */
function EventCard({ e, wide, selected, onOpen }: { e: Summary; wide: boolean; selected: boolean; onOpen: () => void }) {
  const run = useRowAction();
  const reviewItem = useMutation(api.admin.reviewItem);
  const where = e.placeName ?? p('word.noPlace');
  const line = dots(wide && formatTime(e.startsAt), where, e.suggestion && `${p('found')} ${e.source}`);
  const problems = wrong(e);
  return (
    <View
      style={{
        // Desk: three to a row, and a day's last card keeps its size instead of filling the row.
        flexGrow: wide ? 0 : 1,
        flexBasis: wide ? '31%' : '100%',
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
        onPress={onOpen}
        style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {wide ? null : <Stub time={e.startsAt} />}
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
            <Button variant="tonal" label={p('look')} onPress={onOpen} />
          ) : (
            <Button variant="tonal" icon="check" label={p('accept')} onPress={() => run(() => reviewItem({ kind: 'event', id: e._id, approve: true }), p('accepted'))} />
          )}
        </Actions>
      ) : null}
    </View>
  );
}

/** A day: its date, how many events guests see, how full that is beside the week, then its cards, suggestions and "+ Event". */
function DayBlock({
  day,
  data,
  counts,
  wide,
  now,
  filter,
  selected,
  onOpen,
  adding,
  setAdding,
}: {
  day: Day;
  data: Data;
  counts: number[];
  wide: boolean;
  now: number;
  filter: WeekFilter;
  selected?: string;
  onOpen: (id: string) => void;
  adding: boolean;
  setAdding: (adding: Adding) => void;
}) {
  const [all, setAll] = useState(false);
  const tz = data.timezone;
  const shown = day.events.filter(keeps(filter));
  const events = shown.filter((e) => !e.suggestion);
  const suggestions = shown.filter((e) => e.suggestion);
  const cut = wide && !all && events.length > SHOWN ? SHOWN - 1 : events.length;
  const ahead = atDay(day.from, 1, tz) > now;
  const weekday = new Intl.DateTimeFormat(i18n.locale, { weekday: 'long', timeZone: tz }).format(day.from);
  const date = new Intl.DateTimeFormat(i18n.locale, { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: tz }).format(day.from);
  // The usual evening of that day; a day that is already past 20:00 keeps the form's own start.
  const evening = atDay(day.from, 0, tz, 20);
  const card = (e: Summary, i: number) => (
    <StaggerIn key={e._id} index={i}>
      <EventCard e={e} wide={wide} selected={e._id === selected} onOpen={() => onOpen(e._id)} />
    </StaggerIn>
  );
  const cards = { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } as const;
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
          <View style={{ width: `${Math.round(density(day.count, counts, FULL) * 100)}%`, height: '100%', backgroundColor: colors.label }} />
        </View>
        {day.thin && ahead ? <Badge label={p('thin')} /> : null}
      </View>
      {events.length > 0 ? (
        <View style={cards}>
          {events.slice(0, cut).map(card)}
          {cut < events.length ? <Button variant="plain" label={p('more', { count: events.length - cut })} onPress={() => setAll(true)} /> : null}
        </View>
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
      {adding ? (
        <Appear style={{ gap: space.md }}>
          <QuickEvent cityId={data.cityId} onDone={() => setAdding(undefined)} startsAt={evening > now ? evening : undefined} />
        </Appear>
      ) : ahead ? (
        <Actions>
          <Button variant="tonal" icon="add" label={p('addOn', { day: weekday })} onPress={() => setAdding(day.from)} />
        </Actions>
      ) : null}
    </View>
  );
}

/**
 * The week of the city: a switcher (past weeks too), a line that says how the week stands, then its days. Phone: the
 * days as chips with their counts and the picked day under them. Desk: every day, its cards in wrapping rows.
 */
export function Week({ wide, filter, selected, onOpen, adding, setAdding, day }: { wide: boolean; filter: WeekFilter; selected?: string; onOpen: (id: string) => void; adding: Adding; setAdding: (adding: Adding) => void; /** `YYYY-MM-DD`: open on this day (a link from Zahlen). */ day?: string }) {
  const { slug } = useCity();
  // shortcut: the week is cut in the launch city's time zone until the answer names the city's own; send the city's zone with `useCity` when a second zone is listed.
  const tz = CITY_TZ;
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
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
  const fmt = useMemo(() => new Intl.DateTimeFormat(i18n.locale, { day: 'numeric', month: 'numeric', timeZone: data?.timezone ?? tz }), [data?.timezone, tz]);
  const short = useMemo(() => new Intl.DateTimeFormat(i18n.locale, { weekday: 'short', timeZone: data?.timezone ?? tz }), [data?.timezone, tz]);
  const long = useMemo(() => new Intl.DateTimeFormat(i18n.locale, { weekday: 'long', timeZone: data?.timezone ?? tz }), [data?.timezone, tz]);
  if (!data) return <ListSkeleton rows={4} />;

  const days = data.days;
  const start = days[0].from;
  const end = atDay(days[6].from, 1, data.timezone);
  const index = picked ?? dayIndex(days, focus !== undefined && focus >= start && focus < end ? focus : now, end);
  const counts = days.map((d) => d.count);
  const thin = days.filter((d, i) => d.thin && (days[i + 1]?.from ?? end) > now).map((d) => long.format(d.from));
  const move = (weeks: number) => {
    haptic.select();
    setFrom(atDay(from, 7 * weeks, tz));
    setAdding(undefined);
  };
  const addingAt = adding === 'pick' ? days[index].from : adding;
  const block = (day: Day) => (
    <DayBlock key={day.date} day={day} data={data} counts={counts} wide={wide} now={now} filter={filter} selected={selected} onOpen={onOpen} adding={addingAt === day.from} setAdding={setAdding} />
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
              {`${fmt.format(start)} – ${fmt.format(days[6].from)}`}
            </ThemedText>
          </Swap>
          <IconButton variant="plain" icon="chevron" iconSize="body" label={t('manage.content.nextWeek')} onPress={() => move(1)} />
        </View>
        <Swap id={`${start} ${thin.join()}`}>
          <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
            {dots(start === current ? p('thisWeek') : p('weekOf', { date: fmt.format(start) }), p('live', { count: counts.reduce((a, b) => a + b, 0) }), thin.length > 0 && p('thinDays', { count: thin.length, days: thin.join(', ') }))}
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
          <Swap id={start} style={{ gap: space.xl }}>
            {days.map(block)}
          </Swap>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
              {days.map((d, i) => (
                <Chip key={d.date} label={`${short.format(d.from)} ${d.count}`} selected={i === index} onPress={() => setPicked(i)} />
              ))}
            </ScrollView>
            <Swap id={days[index].date}>{block(days[index])}</Swap>
          </>
        )}
      </Animated.View>
    </View>
  );
}
