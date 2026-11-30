import { useQuery } from 'convex/react';
import { Stack, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { SectionHeader } from '@/components/card';
import { Icon } from '@/components/icon';
import { Appear, skeletonOut } from '@/components/motion';
import { Page, pageContent } from '@/components/page';
import { PosterCard } from '@/components/poster';
import { ScreenMessage } from '@/components/screen-state';
import { useGoBack } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { noBarTitle, radius, space, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { EventCard, EventCardSkeleton, PlaceCard } from '@/screens/feed/event-card';


/**
 * This week's Wochenend-Drop: undefined while loading, null when there is none (an empty one counts as none).
 * The clock is rounded to the hour, so the feed teaser and /drop share one subscription.
 */
export function useDrop() {
  const [now] = useState(() => queryClock(Date.now(), HOUR));
  const { slug } = useCity();
  const drop = useQuery(api.drop.current, { citySlug: slug, now });
  return drop && drop.items.length === 0 ? null : drop;
}

/** The brand moment at the top of the feed: the poster as a card that opens /drop. Renders nothing without a drop. */
export function DropTeaser() {
  const drop = useDrop();
  const router = useRouter();
  const poster = usePoster();
  if (!drop) return null;
  const picks = t('drop.picks', { count: drop.items.length });
  return (
    // It arrives after the feed's header is already there: fade in instead of popping.
    <Appear>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={`${t('drop.label')}: ${drop.title}. ${picks}`}
        onPress={() => router.push('/drop' as Href)}
        style={{ borderRadius: radius.xxl, borderCurve: 'continuous' }}>
        <PosterCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon name="drop" size="inline" color={poster.fg} />
            <ThemedText variant="label" style={{ color: poster.fg }}>{t('drop.label')}</ThemedText>
          </View>
          <View style={{ gap: space.sm }}>
            <ThemedText variant="displaySmall" style={{ color: poster.fg }}>
              {drop.title}
            </ThemedText>
            {drop.intro ? (
              <ThemedText numberOfLines={2} style={{ color: poster.muted }}>
                {drop.intro}
              </ThemedText>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <ThemedText variant="label" style={{ color: poster.fg }}>{picks}</ThemedText>
            <Icon name="chevron" size="inline" color={poster.fg} />
          </View>
        </PosterCard>
      </Touchable>
    </Appear>
  );
}

/** The Drop itself (/drop, also the push's deep link): title, intro, then each pick as its feed card under the editor's line. */
export function Drop() {
  const drop = useDrop();
  const { age } = useAge();
  const back = useGoBack();
  if (drop === null) {
    return (
      <>
        <Stack.Screen options={{ headerTitle: noBarTitle }} />
        <ScreenMessage
          icon="clock"
          title={t('drop.emptyTitle')}
          body={t('drop.emptyBody')}
          action={{ label: t('drop.toFeed'), onPress: back }}
        />
      </>
    );
  }
  return (
    <Page title={drop?.title} subtitle={drop?.intro || undefined}>
      {/* No bar title while loading or empty either: the page never shows two titles. */}
      <Stack.Screen options={{ headerTitle: noBarTitle }} />
      {drop === undefined ? (
        <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
          {/* The title's room, so the cards don't jump down when it arrives with the Drop. */}
          <View style={{ gap: space.sm }}>
            <Skeleton width="70%" height={space.xxl} />
            <Skeleton width="45%" height={space.lg} />
          </View>
          <EventCardSkeleton />
          <EventCardSkeleton />
        </Animated.View>
      ) : (
        // A plain map, not a virtualized list: at most 7 picks. The first ones arrive one after another (MOTION.md).
        drop.items.map((item, i) => (
          <StaggerIn key={item.kind === 'event' ? item.event._id : item.place._id} index={i}>
            <View style={{ gap: space.sm }}>
              {item.blurb ? <SectionHeader level="editorial" title={item.blurb} /> : null}
              {item.kind === 'event' ? <EventCard item={item.event} age={age} /> : <PlaceCard item={item.place} age={age} />}
            </View>
          </StaggerIn>
        ))
      )}
    </Page>
  );
}
