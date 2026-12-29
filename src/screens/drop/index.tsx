import { useQuery } from 'convex/react';
import { Stack, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { HOUR, MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Icon } from '@/components/icon';
import { Appear, skeletonOut, slide, Swap } from '@/components/motion';
import { Page, pageContent, PageTitle } from '@/components/page';
import { PosterCard } from '@/components/poster';
import { Message, OfflineMessage, ScreenMessage, useOffline, VisibleCenter } from '@/components/screen-state';
import { useGoBack } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { control, noBarTitle, radius, space, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useDropOptIn } from '@/hooks/use-drop-opt-in';
import { useKept } from '@/hooks/use-kept';
import { useMe } from '@/hooks/use-me';
import { useNow } from '@/hooks/use-now';
import { useGate } from '@/hooks/use-nudge';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { errorText } from '@/utils/manage-error';
import { useSignals } from '@/screens/crew';
import { EventCard, EventCardSkeleton, PlaceCard } from '@/screens/feed/event-card';


/**
 * This week's Wochenend-Drop: undefined while loading, null when there is none (an empty one counts as none).
 * The clock is rounded to the hour, so the feed teaser and /drop share one subscription, and it moves on: the feed is
 * never unmounted. The last answer stays until the next hour's is there.
 */
export function useDrop() {
  const now = queryClock(useNow(5 * MIN), HOUR);
  const { slug } = useCity();
  const drop = useKept(useQuery(api.drop.current, { citySlug: slug, now, lang: i18n.locale }), slug);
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

// Thrown inside `run` when the phone said no, so the action fails with its own words instead of a toast.
const DENIED = new Error('notifications denied');

/**
 * Before Thursday's Drop (native): the clock message, then "Sag mir Bescheid", which turns the Drop push on (the same
 * switch as in Einstellungen; guests get the sign-in sheet), and the quiet way to tonight's feed. Once it is on, the
 * button gives way to a quiet line in the same room, so nothing below moves.
 */
function DropSoon({ onFeed }: { onFeed: () => void }) {
  const me = useMe();
  const gate = useGate();
  const { setDrop } = useDropOptIn();
  const { busy, error, run } = useRun((e) => (e === DENIED ? t('common.pushOff') : errorText(e)));
  const turnOn = () =>
    run(async () => {
      if (!(await setDrop(true))) throw DENIED;
    }, t('drop.notifyDone'));
  const notify = () => {
    if (gate('follow', undefined, turnOn)) turnOn();
  };
  const state = me === undefined ? 'loading' : me?.dropOptIn ? 'on' : 'off';
  return (
    <ThemedView style={{ flex: 1, justifyContent: 'center' }}>
      {/* The error line makes room above the action: the message and the actions glide instead of jumping. */}
      <Animated.View layout={slide}>
        <Message icon="clock" title={t('drop.emptyTitle')} body={t('drop.emptyBody')} />
      </Animated.View>
      {/* Message's padding is for a lone message: pull the actions up to it (as the update screen does). */}
      <Animated.View layout={slide} style={{ alignItems: 'center', gap: space.sm, marginTop: -space.xxl, paddingHorizontal: space.xl }}>
        <StatusLine error text={error} align="center" />
        <Swap id={state} style={{ minHeight: control.md, justifyContent: 'center' }}>
          {state === 'on' ? (
            <ThemedText variant="subhead" tone="secondaryLabel" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
              {t('drop.notifyOn')}
            </ThemedText>
          ) : state === 'off' ? (
            <Button label={t('drop.notify')} icon="bell" onPress={notify} busy={busy} />
          ) : null}
        </Swap>
        <Button variant="plain" label={t('common.toFeed')} onPress={onFeed} />
      </Animated.View>
    </ThemedView>
  );
}

/** The Drop itself (/drop, also the push's deep link): title, intro, then each pick as its feed card under the editor's line. */
export function Drop() {
  const drop = useDrop();
  const { age } = useAge();
  const signals = useSignals();
  const back = useGoBack();
  // No connection and no Drop for a while: the error with a retry instead of the skeleton (golden rule 12).
  const { offline, retry } = useOffline(drop === undefined);
  if (drop === null) {
    return (
      <>
        <Stack.Screen options={{ headerTitle: noBarTitle }} />
        {/* The web has no push: nothing to be told, only the way on. */}
        {process.env.EXPO_OS === 'web' ? (
          <ScreenMessage
            icon="clock"
            title={t('drop.emptyTitle')}
            body={t('drop.emptyBody')}
            action={{ label: t('common.toFeed'), onPress: back }}
          />
        ) : (
          <DropSoon onFeed={back} />
        )}
      </>
    );
  }
  return (
    <Page>
      {/* A brand moment: the Drop's own title in the display font, and no bar title beside it (also while loading or empty). */}
      <Stack.Screen options={{ headerTitle: noBarTitle }} />
      {drop ? <PageTitle title={drop.title} subtitle={drop.intro || undefined} /> : null}
      {offline ? (
        <VisibleCenter tabBar={false}>
          <Appear>
            <OfflineMessage onRetry={retry} />
          </Appear>
        </VisibleCenter>
      ) : drop === undefined ? (
        <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
          {/* The title's room, so the cards don't jump down when it arrives with the Drop. */}
          <View style={{ gap: space.sm }}>
            <Skeleton line="display" width="72%" />
            <Skeleton line="body" width="48%" row={1} />
          </View>
          <EventCardSkeleton row={1} />
          <EventCardSkeleton row={3} />
        </Animated.View>
      ) : (
        // A plain map, not a virtualized list: at most 7 picks. The first ones arrive one after another (MOTION.md).
        drop.items.map((item, i) => (
          <StaggerIn key={item.kind === 'event' ? item.event._id : item.place._id} index={i}>
            <View style={{ gap: space.sm }}>
              {item.blurb ? <SectionHeader level="editorial" title={item.blurb} /> : null}
              {item.kind === 'event' ? <EventCard item={item.event} age={age} signal={signals.events[item.event._id]} /> : <PlaceCard item={item.place} age={age} signal={signals.places[item.place._id]} />}
            </View>
          </StaggerIn>
        ))
      )}
    </Page>
  );
}
