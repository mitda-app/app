// The Kino page (/kino): one day's films as a shelf of posters, Entdecken's bar on top (mock-ups kino-3.html, kino-4.html).
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { DayStrip } from '@/components/day-strip';
import { Appear, Swap, useFadeThrough } from '@/components/motion';
import { Page } from '@/components/page';
import { Message, OfflineMessage, useOffline } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { filmPoster, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { BarButton, BarDays } from '@/screens/feed/day-bar';
import { haptic } from '@/utils/haptics';

import { applyKinoFilters, kinoFilterLabels, resetKinoFilters, useKinoFilters } from './filters';
import { dayLabel, DAYS, FilmShelf, useProgramme } from './parts';

const ios = process.env.EXPO_OS === 'ios';

const dayOf = (raw: string | undefined) => {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n < DAYS ? n : 0;
};

/**
 * `/kino`, a pushed page with the bar title "Kino" (`?place=` narrows it to one cinema, whose name is then the title;
 * `?day=` opens on a later day). On top Entdecken's bar: the filter button (`/kino-filter`, on the selected disc while
 * a filter is on) and the days; with a filter on, the line that says which, with Zurücksetzen. Then the day's films as a
 * shelf (`FilmShelf`): a tile opens the film's page, where its times are and the evening starts. A new day or filter
 * fades through (`useFadeThrough`): the skeleton only shows on the first load or when the answer is slow, never for a
 * filter (filtered on the device).
 * shortcut: the shelf is a plain list in the page's scroll view, as a day has about 15 films; a virtualized grid once a
 * region has several cinemas (it would mean leaving `Page`).
 */
export function KinoPage() {
  const params = useLocalSearchParams<{ place?: string; day?: string }>();
  const placeId = (params.place || undefined) as Id<'places'> | undefined;
  const [offset, setOffset] = useState(() => dayOf(params.day));
  const filters = useKinoFilters();
  const tz = useCity().city?.timezone;
  const { data, now } = useProgramme(offset, placeId);
  const { offline, retry } = useOffline(data === undefined);
  const labels = kinoFilterLabels(filters);

  // One object per answer and filter, so the fade-through sees a new page only when there is one.
  const page = useMemo(() => (data === undefined ? undefined : { films: data ? applyKinoFilters(data.films, filters, tz) : [], any: !!data?.films.length }), [data, filters, tz]);
  const { shown, pageStyle, skeletonStyle } = useFadeThrough(page, `${offset}:${labels.join()}`);
  const cinema = placeId ? data?.cinemas.find((c) => c._id === placeId) : undefined;
  const days = Array.from({ length: DAYS }, (_, i) => ({ value: String(i), label: dayLabel(i, now) }));
  const reset = () => {
    haptic.select();
    resetKinoFilters();
  };

  // A row of three posters with their two lines.
  const skeleton = (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ flex: 1, gap: space.sm }}>
          <Skeleton height={filmPoster.rail / filmPoster.aspect} />
          <Skeleton height={space.lg} width="80%" />
          <Skeleton height={space.md} width="50%" />
        </View>
      ))}
    </View>
  );

  const empty = () =>
    labels.length && shown?.any ? (
      <Message icon="cheeky-blob" title={t('kino.empty.filtered')} body={t('kino.empty.filteredBody')} action={{ label: t('filter.reset'), onPress: reset }} />
    ) : offset === 0 ? (
      <Message icon="calm-blob" title={t('kino.empty.today')} body={t('kino.empty.todayBody')} action={{ label: t('kino.empty.tomorrow'), onPress: () => setOffset(1) }} />
    ) : (
      <Message icon="calm-blob" title={t('kino.empty.day')} body={t('kino.empty.dayBody')} />
    );

  return (
    <Page title={cinema?.name ?? t('kino.title')}>
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <BarButton
            icon="filter"
            on={labels.length > 0}
            label={labels.length ? t('filter.openCount', { count: labels.length }) : t('filter.open')}
            onPress={() => router.push(`/kino-filter?day=${offset}${placeId ? `&place=${placeId}` : ''}` as Href)}
          />
          <BarDays>
            <DayStrip label={t('kino.day')} options={days} value={String(offset)} onChange={(v) => setOffset(Number(v))} />
          </BarDays>
        </View>
        {labels.length ? (
          <Appear>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Swap id={labels.join(' · ')} style={{ flex: 1 }}>
                <ThemedText variant="label" numberOfLines={2}>
                  {labels.join(' · ')}
                </ThemedText>
              </Swap>
              {/* Off iOS the label, not the button's padding, ends at the content edge. */}
              <Button variant="plain" label={t('filter.reset')} onPress={reset} style={ios ? undefined : { marginEnd: -space.xl }} />
            </View>
          </Appear>
        ) : null}
      </View>

      {offline ? (
        <OfflineMessage onRetry={retry} />
      ) : (
        <View>
          {shown ? (
            <Animated.View style={pageStyle}>{shown.films.length ? <FilmShelf films={shown.films} now={now} offset={offset} stagger /> : empty()}</Animated.View>
          ) : null}
          {/* The skeleton lies over the page while the next one is late, and takes the room on the first load. */}
          <Animated.View pointerEvents="none" style={[shown ? StyleSheet.absoluteFill : undefined, skeletonStyle]}>
            {skeleton}
          </Animated.View>
        </View>
      )}
    </Page>
  );
}
