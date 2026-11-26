import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { ListRow, reviewBadge, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Media } from '@/components/media';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { formatLong, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { startOfDay, toYmd } from '@/utils/manage-dates';

import { Page } from '../page';
import { addDays, cityDate, weekStartOf } from './program';
import { confirm, PickOne, useRun } from './shared';

type Row = FunctionReturnType<typeof api.manage.events>[number];
type Filter = 'live' | 'review' | 'draft' | 'past';

const FILTERS = (['live', 'review', 'draft', 'past'] as const).map((value) => ({ value, label: t(`manage.content.filter.${value}`) }));
const matches = (e: Row, filter: Filter) =>
  filter === 'review' ? !!e.review : filter === 'draft' ? e.status === 'draft' && !e.review : filter === 'live' ? e.status === 'published' && !e.review : true;

// Device-local days, like the forms' date fields (src/utils/manage-dates.ts).
const weekdayFmt = new Intl.DateTimeFormat(i18n.locale, { weekday: 'short' });
const dateFmt = new Intl.DateTimeFormat(i18n.locale, { day: 'numeric', month: 'short' });
const longDayFmt = new Intl.DateTimeFormat(i18n.locale, { weekday: 'long', day: 'numeric', month: 'long' });
const THUMB = touchTarget * 1.5;
const rowStyle = { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md } as const;

/** One event: picture (or its brand art), title, when and where, state badges. `trailing` sits before the chevron. */
function EventRow({ e, withDate, onPress, trailing }: { e: Row; withDate?: boolean; onPress: () => void; trailing?: ReactNode }) {
  const badge = reviewBadge(e.review, e.status);
  return (
    <Touchable row accessibilityRole="button" onPress={onPress} style={[rowStyle, { minHeight: touchTarget }]}>
      <View style={{ width: THUMB, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
        <Media image={e.image} kind="event" seed={e._id} categories={e.categories} aspect={1} />
      </View>
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="headline">{e.title}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
          {[withDate ? formatLong(e.startsAt) : formatTime(e.startsAt), e.placeName].filter(Boolean).join(' · ')}
        </ThemedText>
        {badge || e.seriesId ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.xxs }}>
            {badge ? <Badge label={badge.label} muted={badge.tone === 'muted'} /> : null}
            {e.seriesId ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                <Icon name="repeat" size="inline" color={colors.secondaryLabel} />
                <ThemedText variant="caption" tone="secondaryLabel">
                  {t('manage.content.repeatMark')}
                </ThemedText>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      {trailing}
      <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
    </Touchable>
  );
}

/** Loading state shaped like the page: the filter and week card, then rows with a picture. */
function ProgramSkeleton({ rowsOnly }: { rowsOnly?: boolean }) {
  return (
    <View style={{ gap: space.xl }}>
      {rowsOnly ? null : <Skeleton height={touchTarget * 4} />}
      <View style={{ gap: space.md }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Skeleton width={THUMB} height={THUMB} />
            <View style={{ flex: 1, gap: space.sm }}>
              <Skeleton width="70%" height={20} />
              <Skeleton width="45%" height={16} />
            </View>
          </View>
        ))}
      </View>
    </View>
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
  // Past events only when they are looked at: an earlier week, or the "Vergangene" filter.
  const needPast = filter === 'past' || week < today;
  const past = useQuery(api.manage.events, needPast ? { organizerId: org, scope: 'past', now } : 'skip');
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
  const newOn = (ms: number) => go(`event/new?date=${toYmd(ms)}`);
  const flat = filter === 'past' ? past : upcoming.filter((e) => filter && matches(e, filter));

  /** Series dates can be left out right here (convex/series.ts skip / unskip). */
  const skipAction = (e: Row) => {
    if (!e.seriesId || e.startsAt <= now || e.review) return undefined;
    const date = { organizerId: org, seriesId: e.seriesId, date: e.occurrence ?? cityDate(e.startsAt) };
    if (e.status === 'cancelled') return <Button variant="tonal" label={t('manage.content.unskip')} onPress={() => run(() => unskip(date))} />;
    if (e.status !== 'published') return undefined;
    return <Button variant="tonal" label={t('manage.content.skip')} onPress={() => confirm(t('manage.content.skipConfirm'), t('manage.content.skip'), () => run(() => skip(date)))} />;
  };

  return (
    <Page title={t('manage.content.program')}>
      <Section>
        <PickOne options={FILTERS} value={filter} onChange={setFilter} />
        {filter ? null : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, paddingTop: space.sm }}>
            <Touchable
              accessibilityRole="button"
              accessibilityLabel={t('manage.content.prevWeek')}
              onPress={() => move(-1)}
              style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
              {/* The theme has one chevron: mirrored for "back". On a wrapper, because Touchable owns its own transform. */}
              <View style={{ transform: [{ scaleX: -1 }] }}>
                <Icon name="chevron" color={colors.label} />
              </View>
            </Touchable>
            <ThemedText variant="headline" accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
              {`${dateFmt.format(week)} – ${dateFmt.format(days[6])}`}
            </ThemedText>
            <Touchable
              accessibilityRole="button"
              accessibilityLabel={t('manage.content.nextWeek')}
              onPress={() => move(1)}
              style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="chevron" color={colors.label} />
            </Touchable>
          </View>
        )}
        {filter ? null : (
          <View
            // A sideways swipe moves by a week; the arrows above do the same for everyone else.
            onTouchStart={(e) => {
              touchX.current = e.nativeEvent.pageX;
            }}
            onTouchEnd={(e) => {
              const dx = e.nativeEvent.pageX - touchX.current;
              if (Math.abs(dx) > THUMB) move(dx < 0 ? 1 : -1);
            }}
            style={{ flexDirection: 'row', padding: space.sm, gap: space.xxs }}>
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
                  style={{
                    flex: 1,
                    minHeight: touchTarget,
                    alignItems: 'center',
                    gap: space.xxs,
                    paddingVertical: space.sm,
                    borderRadius: radius.md,
                    borderCurve: 'continuous',
                    backgroundColor: selected ? colors.fill : 'transparent',
                  }}>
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
          </View>
        )}
        {!filter && week !== weekStartOf(now) ? (
          <View style={{ padding: space.md }}>
            <Button
              variant="tonal"
              icon="calendar"
              label={t('manage.content.thisWeek')}
              onPress={() => {
                setWeek(weekStartOf(now));
                setDay(today);
              }}
            />
          </View>
        ) : null}
      </Section>

      {error ? (
        <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}

      {filter ? (
        !flat ? (
          <ProgramSkeleton rowsOnly />
        ) : flat.length === 0 ? (
          <Message icon="calendar" title={t(`manage.content.filterEmpty.${filter}`)} action={{ label: t('manage.content.showAll'), onPress: () => setFilter(undefined) }} />
        ) : (
          <Section title={t(`manage.content.filter.${filter}`)}>
            {flat.map((e) => (
              <EventRow
                key={e._id}
                e={e}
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
          {dayEvents.map((e) => (
            <EventRow key={e._id} e={e} onPress={go(`event/${e._id}`)} trailing={skipAction(e)} />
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
        <Message icon="history" title={longDayFmt.format(day)} body={t('manage.content.dayPast')} />
      )}

      <Section>
        <ListRow icon="add" title={t('manage.content.newEvent')} onPress={go('event/new')} />
        <ListRow icon="repeat" title={t('manage.content.series')} subtitle={t('manage.content.seriesHint')} onPress={go('series')} />
      </Section>
    </Page>
  );
}
