// The Kino page (/kino): one day's films, by mood, only what is still ahead (mock-up kino-2.html, screen 2).
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { Id } from '@convex/_generated/dataModel';
import { Badge } from '@/components/badge';
import { Chip } from '@/components/chip';
import { DayStrip } from '@/components/day-strip';
import { Section } from '@/components/form';
import { Appear, useFadeThrough } from '@/components/motion';
import { Page } from '@/components/page';
import { EdgeMask, ScrollHint, useEdgeFade, useScrollHints } from '@/components/scroll-hint';
import { Message, OfflineMessage, useOffline } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { filmPoster, space } from '@/constants/theme';
import { t } from '@/i18n';

import { byMood, dayLabel, DAYS, FilmRow, kinotagText, MOODS, openEvening, useProgramme, type Mood } from './parts';

const dayOf = (raw: string | undefined) => {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n < DAYS ? n : 0;
};

/**
 * `/kino`, a pushed page with the bar title "Kino" (`?place=` narrows it to one cinema, whose name is then the title;
 * `?day=` opens on a later day). The days, the moods, the cheap day when it is one, then one row per film with its
 * times; a time opens the evening sheet. A new day or mood fades through (`useFadeThrough`): the skeleton only shows
 * on the first load or when the answer is slow, never for the mood (filtered on the device).
 * shortcut: a plain list in the page's scroll view, as a day has about 15 films; a virtualized list once a region has
 * several cinemas (it would mean leaving `Page`).
 */
export function KinoPage() {
  const params = useLocalSearchParams<{ place?: string; day?: string }>();
  const placeId = (params.place || undefined) as Id<'places'> | undefined;
  const [offset, setOffset] = useState(() => dayOf(params.day));
  const [mood, setMood] = useState<Mood>('all');
  const { data, now } = useProgramme(offset, placeId);
  const { offline, retry } = useOffline(data === undefined);
  const chips = useScrollHints();
  const chipsFade = useEdgeFade(chips.more);

  // One object per answer and mood, so the fade-through sees a new page only when there is one.
  const page = useMemo(() => (data === undefined ? undefined : { films: data ? byMood(data.films, mood) : [], cinemas: data?.cinemas ?? [] }), [data, mood]);
  const { shown, pageStyle, skeletonStyle } = useFadeThrough(page, `${offset}:${mood}`);
  const cinema = placeId ? data?.cinemas.find((c) => c._id === placeId) : undefined;
  const cheap = data ? kinotagText(data.cinemas, offset, now) : undefined;
  const days = Array.from({ length: DAYS }, (_, i) => ({ value: String(i), label: dayLabel(i, now) }));

  const skeleton = (
    <View style={{ gap: space.lg }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.md }}>
          <Skeleton width={filmPoster.row} height={filmPoster.row / filmPoster.aspect} />
          <View style={{ flex: 1, gap: space.sm }}>
            <Skeleton height={space.lg} width="60%" />
            <Skeleton height={space.md} width="80%" />
          </View>
        </View>
      ))}
    </View>
  );

  const empty = () =>
    mood !== 'all' && data?.films.length ? (
      <Message icon="cheeky-blob" title={t('kino.empty.mood')} body={t('kino.empty.moodBody')} action={{ label: t('kino.empty.allMoods'), onPress: () => setMood('all') }} />
    ) : offset === 0 ? (
      <Message icon="calm-blob" title={t('kino.empty.today')} body={t('kino.empty.todayBody')} action={{ label: t('kino.empty.tomorrow'), onPress: () => setOffset(1) }} />
    ) : (
      <Message icon="calm-blob" title={t('kino.empty.day')} body={t('kino.empty.dayBody')} />
    );

  return (
    <Page title={cinema?.name ?? t('kino.title')}>
      <View style={{ gap: space.md }}>
        <DayStrip label={t('kino.day')} options={days} value={String(offset)} onChange={(v) => setOffset(Number(v))} />
        {/* Bleeds to the screen edge so the chips scroll under it; where more hides, it runs out softly with a chevron. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -space.lg }}>
          <EdgeMask more={chips.more}>
            <Animated.ScrollView
              {...chips.scroll}
              horizontal
              showsHorizontalScrollIndicator={false}
              accessibilityLabel={t('kino.mood')}
              fadingEdgeLength={chipsFade}
              contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, alignItems: 'center' }}>
              {MOODS.map((m) => (
                <Chip key={m} label={t(`kino.moods.${m}`)} selected={mood === m} onPress={() => setMood(m)} />
              ))}
            </Animated.ScrollView>
          </EdgeMask>
          <ScrollHint side="left" show={chips.more.left} />
          <ScrollHint side="right" show={chips.more.right} />
        </View>
        {cheap ? (
          <Appear style={{ flexDirection: 'row' }}>
            <Badge label={cheap} />
          </Appear>
        ) : null}
      </View>

      {offline ? (
        <OfflineMessage onRetry={retry} />
      ) : (
        <View>
          {shown ? (
            <Animated.View style={pageStyle}>
              {shown.films.length ? (
                <Section>
                  {shown.films.map((film, i) => (
                    <StaggerIn key={film._id} index={i}>
                      <FilmRow film={film} cinemas={shown.cinemas} onPick={(s) => openEvening(s, offset, now, placeId)} />
                    </StaggerIn>
                  ))}
                </Section>
              ) : (
                empty()
              )}
            </Animated.View>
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
