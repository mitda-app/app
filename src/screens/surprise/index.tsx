import { useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import Animated, { useAnimatedRef, useDerivedValue, useReducedMotion, useScrollViewOffset, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import type { Vibe } from '@convex/lib/surprise';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { colors, duration, MaxContentWidth, radius, shadow, shuffle, space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { EventCard, PlaceCard } from '@/screens/feed/event-card';
import { formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import { Dealt, Deck, DECK_BLOCK, type Phase } from './deck';

const VIBES: Vibe[] = ['chill', 'party', 'kultur', 'aktiv'];
const BUDGETS = [
  { value: '1', label: '€' },
  { value: '2', label: '€€' },
  { value: '3', label: '€€€' },
] as const;
const GROUP = { min: 1, max: 20, default: 4 };
const LETTERS = ['A', 'B', 'C'] as const;
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** One line of the setup card: what it asks on the left, the control on the right (below it when the text is large). */
function SetupRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
      <ThemedText variant="headline">{label}</ThemedText>
      {children}
    </View>
  );
}

/**
 * "Überrasch mich" (docs/tech/SURPRISE_ME.md). Top: who is coming and what for, in one card. Below: the table with up
 * to three plans (tabs) and their stops as cards. "Neu mischen" really shuffles: the cards gather into a deck, the deck
 * riffles while the next evening loads, new cards are dealt (./deck.tsx). Changing the setup swaps the cards in place.
 * `?tour=1&start=<placeId>` is the Kneipentour preset from a bar page.
 */
export function Surprise() {
  const params = useLocalSearchParams<{ tour?: string; start?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { age } = useAge();
  const [groupSize, setGroupSize] = useState(GROUP.default);
  const [budget, setBudget] = useState<'1' | '2' | '3'>('2');
  const [vibe, setVibe] = useState<Vibe>();
  const [tour, setTour] = useState(params.tour === '1');
  const [seed, setSeed] = useState(newSeed);
  const [now, setNow] = useState(() => Date.now());
  const [pick, setPick] = useState<(typeof LETTERS)[number]>('A');

  const evenings = useQuery(api.surprise.build, {
    citySlug: 'chemnitz',
    now,
    seed,
    groupSize,
    budget: Number(budget),
    // The Kneipentour preset is party bars (SURPRISE_ME.md).
    vibe: tour ? 'party' : vibe,
    tour,
    startPlaceId: tour ? params.start : undefined,
    age,
  });

  // A shuffle runs at least this long, so the deck is seen even when the answer is instant. Round 0 is the first load.
  const [phase, setPhase] = useState<Phase>('deck');
  const [round, setRound] = useState(0);
  const [doneRound, setDoneRound] = useState(-1);
  useEffect(() => {
    const id = setTimeout(() => setDoneRound(round), reduce ? duration.small : round === 0 ? shuffle.minFirst : shuffle.min);
    return () => clearTimeout(id);
  }, [round, reduce]);
  const shuffled = doneRound === round;

  // What lies on the table. While shuffling the old cards stay until the deck covers them; otherwise new answers swap in place.
  const [shown, setShown] = useState(evenings);
  if (evenings !== undefined && evenings !== shown && (phase === 'table' || shuffled)) {
    setShown(evenings);
    setPick('A');
  }
  // Deal one frame after the new cards are laid out: each card flies from the deck to its measured place.
  const ready = phase === 'deck' && shuffled && evenings !== undefined && shown === evenings;
  useEffect(() => {
    if (!ready) return;
    const id = requestAnimationFrame(() => setPhase('table'));
    return () => cancelAnimationFrame(id);
  }, [ready]);

  // The deck is a screen overlay. It sits at the table's top edge while that is in the lower half of the screen (first
  // load), otherwise in the middle of what is visible, so a shuffle started far down the list happens in front of you.
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollViewOffset(scroll);
  const tableY = useSharedValue(0);
  const viewH = useSharedValue(0);
  // iOS: the bar floats over the page, so the visible part starts below it.
  const headerHeight = useHeaderHeight();
  const barInset = process.env.EXPO_OS === 'ios' ? headerHeight : 0;
  const deckY = useDerivedValue(() => {
    const middle = (barInset + viewH.get() - DECK_BLOCK) / 2;
    const lowest = viewH.get() - DECK_BLOCK - touchTarget - space.xl;
    return Math.max(barInset, Math.min(Math.max(middle, tableY.get() - scrollY.get()), lowest));
  });
  // The same spot in the table's coordinates: where the cards fly to.
  const deckTop = useDerivedValue(() => deckY.get() + scrollY.get() - tableY.get());
  // Once the cards are under the deck, bring the table's top into view: the new cards are dealt there.
  useEffect(() => {
    if (round === 0) return;
    const id = setTimeout(
      () => scroll.current?.scrollTo({ y: tableY.get() - barInset - space.lg, animated: !reduce }),
      reduce ? 0 : shuffle.gather,
    );
    return () => clearTimeout(id);
  }, [round, reduce, barInset, scroll, tableY]);
  const reshuffle = () => {
    haptic.select();
    setPhase('deck');
    setRound(round + 1);
    setSeed(newSeed());
    setNow(Date.now());
  };

  const single = shown?.[0]?.single ?? false;
  const evening = shown?.[single ? 0 : LETTERS.indexOf(pick)] ?? shown?.[0];
  // "Wenig los": the best single picks lie side by side as one hand.
  const stops = single ? (shown ?? []).flatMap((e) => e.stops) : (evening?.stops ?? []);
  const dealt = phase === 'table';
  // Text around the cards crossfades with the deal; it never moves.
  const fade = { opacity: dealt ? 1 : 0, transitionProperty: 'opacity' as const, transitionDuration: duration.small };

  return (
    <ThemedView style={{ flex: 1 }} onLayout={(e) => viewH.set(e.nativeEvent.layout.height)}>
      <Animated.ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          padding: space.lg,
          // Room for the floating button so the last card can scroll above it.
          paddingBottom: insets.bottom + touchTarget + space.xxl,
          gap: space.xl,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}>
        <View style={{ gap: space.sm }}>
          <ThemedText variant="display" accessibilityRole="header">
            {tour ? t('surprise.heroTour') : t('surprise.hero')}
          </ThemedText>
          <ThemedText tone="secondaryLabel">{t('surprise.intro')}</ThemedText>
        </View>

        <View style={{ gap: space.lg, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface }}>
          <SetupRow label={t('surprise.group')}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Button
                variant="tonal"
                label="−"
                accessibilityLabel={t('surprise.fewer')}
                disabled={groupSize <= GROUP.min}
                onPress={() => setGroupSize(groupSize - 1)}
              />
              <ThemedText variant="headline" accessibilityLiveRegion="polite" style={{ fontVariant: ['tabular-nums'], textAlign: 'center' }}>
                {t('surprise.people', { count: groupSize })}
              </ThemedText>
              <Button
                variant="tonal"
                label="+"
                accessibilityLabel={t('surprise.more')}
                disabled={groupSize >= GROUP.max}
                onPress={() => setGroupSize(groupSize + 1)}
              />
            </View>
          </SetupRow>
          {/* The native segmented control is full width, so it sits under its label like the chips. */}
          <View style={{ gap: space.sm }}>
            <ThemedText variant="headline">{t('surprise.budget')}</ThemedText>
            <Segmented options={BUDGETS} value={budget} onChange={setBudget} />
          </View>
          <View style={{ gap: space.sm }}>
            <ThemedText variant="headline">{t('surprise.vibe')}</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {VIBES.map((v) => (
                <Chip
                  key={v}
                  label={t(`surprise.vibes.${v}`)}
                  selected={!tour && vibe === v}
                  onPress={() => {
                    setTour(false);
                    setVibe(vibe === v && !tour ? undefined : v);
                  }}
                />
              ))}
              <Chip label={t('surprise.tour')} selected={tour} onPress={() => setTour(!tour)} />
            </View>
          </View>
        </View>

        {/* The table: the cards are its direct children, so their layout y is in the coordinates of `deckTop`. */}
        <View
          onLayout={(e) => tableY.set(e.nativeEvent.layout.y)}
          accessibilityLabel={dealt ? undefined : t('surprise.mixing')}
          accessibilityLiveRegion="polite"
          style={{ gap: space.lg, minHeight: shuffle.deck.h + touchTarget }}>
          {shown === undefined ? null : shown.length === 0 ? (
            <Animated.View style={fade}>
              <Message
                icon="empty"
                title={t('surprise.emptyTitle')}
                body={t('surprise.emptyBody')}
                action={{ label: t('surprise.toFeed'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
              />
            </Animated.View>
          ) : (
            <>
              <Animated.View style={[{ gap: space.sm }, fade]} pointerEvents={dealt ? 'auto' : 'none'}>
                {single ? (
                  <>
                    <ThemedText variant="displaySmall" accessibilityRole="header">
                      {t('surprise.fewTitle')}
                    </ThemedText>
                    <ThemedText tone="secondaryLabel">{t('surprise.fewBody')}</ThemedText>
                  </>
                ) : (
                  <>
                    <ThemedText variant="displaySmall" accessibilityRole="header">
                      {t('surprise.plans')}
                    </ThemedText>
                    {shown.length > 1 ? (
                      <Segmented
                        options={LETTERS.slice(0, shown.length).map((l) => ({ value: l, label: t('surprise.plan', { letter: l }) }))}
                        value={pick}
                        onChange={setPick}
                      />
                    ) : null}
                    {evening && evening.relaxed.length > 0 ? (
                      <ThemedText tone="secondaryLabel">
                        {t('surprise.relaxed', { list: evening.relaxed.map((r) => t(`surprise.relax.${r}`)).join(', ') })}
                      </ThemedText>
                    ) : null}
                  </>
                )}
              </Animated.View>
              {/* Keyed by seat, not by content: a card that is in the deck gets its new face there, unseen. */}
              {stops.map((stop, i) => (
                <Dealt key={i} phase={phase} index={i} count={stops.length} deckTop={deckTop}>
                  {single ? null : (
                    <ThemedText variant="label" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                      {t(stop.kind === 'event' ? 'surprise.stopAt' : 'surprise.stopFrom', { n: i + 1, time: formatTime(stop.at) })}
                    </ThemedText>
                  )}
                  {stop.kind === 'event' ? <EventCard item={stop.event} age={age} /> : <PlaceCard item={stop.place} age={age} />}
                </Dealt>
              ))}
            </>
          )}
        </View>
      </Animated.ScrollView>
      <Deck phase={phase} cards={stops.length} top={deckY} />

      {/* The one brand-filled action, always in reach. Pressing it mid-shuffle just shuffles on. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: insets.bottom + space.md, alignItems: 'center' }}>
        <Button icon="shuffle" label={t('surprise.reroll')} onPress={reshuffle} style={{ boxShadow: shadow.floating }} />
      </View>
    </ThemedView>
  );
}
