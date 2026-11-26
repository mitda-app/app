import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Icon } from '@/components/icon';
import { PosterCard } from '@/components/poster';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { MaxContentWidth, radius, space, spring, stagger, type, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { EventCard, EventCardSkeleton, PlaceCard } from '@/screens/feed/event-card';

const HOUR = 3600_000;
// Delight moment "Wochenend-Drop opened" (MOTION.md): the first picks come in one after another (theme `stagger`).

/**
 * This week's Wochenend-Drop: undefined while loading, null when there is none (an empty one counts as none).
 * The clock is rounded to the hour, so the feed teaser and /drop share one subscription.
 */
export function useDrop() {
  const [now] = useState(() => Math.floor(Date.now() / HOUR) * HOUR);
  const drop = useQuery(api.drop.current, { citySlug: 'chemnitz', now });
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
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={`${t('drop.label')}: ${drop.title}. ${picks}`}
      onPress={() => router.push('/drop' as Href)}
      style={{ borderRadius: radius.xxl, borderCurve: 'continuous' }}>
      <PosterCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <Icon name="drop" size="inline" color={poster.fg} />
          <Text style={[type.label, { color: poster.fg }]}>{t('drop.label')}</Text>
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
          <Text style={[type.label, { color: poster.fg }]}>{picks}</Text>
          <Icon name="chevron" size="inline" color={poster.fg} />
        </View>
      </PosterCard>
    </Touchable>
  );
}

function enter(i: number) {
  if (i >= stagger.max) return undefined;
  const a = FadeInDown.delay(i * stagger.gap).springify();
  const s = spring.expressive;
  // The token is iOS-shaped (duration + ratio) or Android-shaped (M3 physics); the builder takes either.
  return s.dampingRatio !== undefined ? a.duration(s.duration).dampingRatio(s.dampingRatio) : a.mass(s.mass).stiffness(s.stiffness).damping(s.damping);
}

/** The Drop itself (/drop, also the push's deep link): title, intro, then each pick as its feed card under the editor's line. */
export function Drop() {
  const drop = useDrop();
  const { age } = useAge();
  const router = useRouter();
  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, gap: space.xl, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        {drop === undefined ? (
          <View style={{ gap: space.lg }}>
            <EventCardSkeleton />
            <EventCardSkeleton />
          </View>
        ) : drop === null ? (
          <Message
            icon="hand"
            title={t('drop.emptyTitle')}
            body={t('drop.emptyBody')}
            action={{ label: t('drop.toFeed'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
          />
        ) : (
          <>
            <View style={{ gap: space.sm }}>
              <ThemedText variant="display" accessibilityRole="header">
                {drop.title}
              </ThemedText>
              {drop.intro ? <ThemedText tone="secondaryLabel">{drop.intro}</ThemedText> : null}
            </View>
            {/* A plain map, not a virtualized list: at most 7 picks, and rows of a list must not animate in. */}
            {drop.items.map((item, i) => (
              <Animated.View key={item.kind === 'event' ? item.event._id : item.place._id} entering={enter(i)} style={{ gap: space.sm }}>
                {item.blurb ? <ThemedText variant="headline">{item.blurb}</ThemedText> : null}
                {item.kind === 'event' ? <EventCard item={item.event} age={age} /> : <PlaceCard item={item.place} age={age} />}
              </Animated.View>
            ))}
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}
