import { useMutation, useQuery } from 'convex/react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import Animated, { useAnimatedRef, useDerivedValue, useReducedMotion, useScrollViewOffset, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import type { Mode, Vibe } from '@convex/lib/surprise';
import { CITY_TZ, MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { MenuPill } from '@/components/menu-pill';
import { Appear, Swap } from '@/components/motion';
import { pageContent, PageTitle } from '@/components/page';
import { Message } from '@/components/screen-state';
import { SaveShareRow } from '@/components/save-share-row';
import { useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { control, duration, noBarTitle, shadow, shuffle, space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useWayHome } from '@/hooks/use-home';
import { useLegs } from '@/hooks/use-legs';
import { firstName, useMe } from '@/hooks/use-me';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { EventCard, PlaceCard } from '@/screens/feed/event-card';
import { formatTime } from '@/utils/format';
import { trackUse } from '@/utils/funnel';
import { guestToken, rememberEvening, savedName } from '@/utils/guest';
import { queryClock } from '@/utils/clock';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';
import { shareLink } from '@/utils/share';

import { Dealt, Deck, DECK_BLOCK, type Phase } from './deck';
import { HomeLine } from './home-line';
import { arrival, smartMode } from './legs';
import { startHours } from './start';
import { LegRow, spotOf, StopLabel } from './timeline';
import { homeCheck } from './way-home';

const VIBES: Vibe[] = ['chill', 'party', 'kultur', 'aktiv'];
const BUDGETS = [
  { value: '1', label: '€' },
  { value: '2', label: '€€' },
  { value: '3', label: '€€€' },
] as const;
const GROUP = { sizes: [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20], default: 4 };
// Android and web: room in the pill row for the pills' hitSlop, which can't reach outside the scroll view there (A35).
const pillSlop = process.env.EXPO_OS === 'ios' ? 0 : control.slop;
const newSeed = () => Math.floor(Math.random() * 2 ** 31);
// The clock the evening is built on, in quarter hours: the query's args change four times an hour, not every second.
const QUARTER = 15 * MIN;

/**
 * "Überrasch mich" (docs/tech/SURPRISE_ME.md). The evening is the screen: under its title a row of pills (who,
 * budget, from when, what for), each a menu; a change swaps the cards in place. The table holds one evening, its stops
 * as cards and the way between them as legs on a rail (./timeline.tsx), then save and share. A stop can be kept
 * ("Behalten"): it stays on the table through "Neu mischen" and the engine builds around it.
 * "Neu mischen" really shuffles: the cards gather into a deck, the deck riffles while the next evening loads, new cards
 * are dealt (./deck.tsx). Changing the setup swaps the cards in place. `?tour=1&start=<placeId>` is the Kneipentour
 * preset from a bar page.
 */
export function Surprise() {
  const params = useLocalSearchParams<{ tour?: string; start?: string }>();
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const [barH, setBarH] = useState<number>(control.md);
  const reduce = useReducedMotion();
  const { age } = useAge();
  const [groupSize, setGroupSize] = useState(GROUP.default);
  const [budget, setBudget] = useState<'1' | '2' | '3'>('2');
  const [vibe, setVibe] = useState<Vibe>();
  const [tour, setTour] = useState(params.tour === '1');
  const [seed, setSeed] = useState(newSeed);
  // Kept stops (event or place ids): toggled on the table, sent with the next "Neu mischen" only, so a tap never
  // rebuilds the evening under the guest's thumb. `held`: the seats that stay put while the others are shuffled.
  const [kept, setKept] = useState<string[]>([]);
  const [keep, setKeep] = useState<string[]>();
  const [held, setHeld] = useState<number[]>([]);
  // Time moves on: started events drop out, passed start hours go. A new quarter swaps the cards in place.
  const now = queryClock(useNow(MIN), QUARTER);
  // "Wann geht's los?": a full hour tonight, undefined = now. A chosen hour that has passed counts as now.
  const [start, setStart] = useState(() => startHours(Date.now(), CITY_TZ).initial);
  const { hours } = startHours(now, CITY_TZ);
  const startAt = start !== undefined && start > now ? start : undefined;
  // Getting home: the evening is cut to end by then (HomeLine's "Rechtzeitig heim"). Kept through "Neu mischen".
  const [endBy, setEndBy] = useState<number>();
  const { slug } = useCity();
  // Opening this page starts an evening (`trackUse`: once per session).
  useEffect(() => trackUse('surprise', slug), [slug]);

  const built = useQuery(api.surprise.build, {
    citySlug: slug,
    now,
    seed,
    groupSize,
    budget: Number(budget),
    // The Kneipentour preset is party bars (SURPRISE_ME.md).
    vibe: tour ? 'party' : vibe,
    tour,
    startPlaceId: tour ? params.start : undefined,
    age,
    endBy,
    startAt,
    keep,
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
  const [shown, setShown] = useState(built);
  // Leg modes the user picked (by stop index) and the saved evening's link: both belong to the evening on the table.
  const [modes, setModes] = useState<Record<number, Mode>>({});
  const [token, setToken] = useState<string>();
  if (built !== undefined && built !== shown && (phase === 'table' || shuffled)) {
    setShown(built);
    // A live update of the same evening keeps them; another evening starts unsaved, on the engine's modes.
    if (keyOf(built) !== keyOf(shown)) {
      setModes({});
      setToken(undefined);
      const ids = new Set(built?.stops.map(idOf));
      setKept(kept.filter((id) => ids.has(id)));
    }
  }
  // For a save that resolves after a reshuffle or a mode change (see `make`).
  const tableKey = useRef(keyOf(shown));
  const latestModes = useRef(modes);
  useEffect(() => {
    tableKey.current = keyOf(shown);
    latestModes.current = modes;
  }, [shown, modes]);
  // Deal one frame after the new cards are laid out: each card flies from the deck to its measured place.
  const ready = phase === 'deck' && shuffled && built !== undefined && shown === built;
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
    const keeping = kept.filter((id) => stops.some((s) => idOf(s) === id));
    setKeep(keeping.length ? keeping : undefined);
    setHeld(stops.flatMap((s, i) => (keeping.includes(idOf(s)) ? [i] : [])));
    setPhase('deck');
    setRound(round + 1);
    setSeed(newSeed());
  };

  // "Wenig los": the best single picks lie side by side as one hand, with no legs between them.
  const single = shown?.single ?? false;
  const stops = shown?.stops ?? [];
  // The leg into stop i, live from the planner: leaving after the stop before ends, arriving by the stop's time (none
  // into stop 1: that is the start). Its mode is the guest's pick, else the smartest one (./legs.ts).
  const legs = useLegs(
    stops.map((s, i) => (single || i === 0 ? null : { from: spotOf(stops[i - 1]).at, to: spotOf(s).at, arriveBy: s.at, leaveAfter: stops[i - 1].end ?? undefined })),
  );
  const modeOf = (i: number): Mode => modes[i] ?? smartMode(legs[i], stops[i]?.at ?? 0, stops[i]?.leg?.mode ?? 'walk');
  // When the group really gets there on that mode: a place starts at the arrival, an event says how late.
  const arrived = stops.map((s, i) => (i === 0 || single ? { at: s.at, late: 0 } : arrival(legs[i]?.[modeOf(i)], s.at, s.kind)));
  // The last connection home from the last stop, leaving after the group gets there (SURPRISE_ME.md item 5).
  const last = single ? undefined : stops[stops.length - 1];
  const lastAt = last?.kind === 'place' ? last.place : (last?.event.place ?? undefined);
  const { home, answer } = useWayHome(lastAt, last?.at ?? now);
  const check = last ? homeCheck(answer, last.end ?? last.at, now) : undefined;
  const dealt = phase === 'table';
  const relaxed = shown && shown.relaxed.length > 0 ? t('surprise.relaxed', { list: shown.relaxed.map((r) => t(`surprise.relax.${r}`)).join(', ') }) : null;

  // Save and share (convex/evenings.ts): "Merken" makes the link once; "Teilen" makes it if needed and opens the share sheet.
  const create = useMutation(api.evenings.create);
  const setMode = useMutation(api.evenings.setMode);
  const me = useMe();
  const { busy, error, setError, run } = useRun();
  const [doing, setDoing] = useState<'save' | 'share'>();
  const make = async () => {
    if (token) return token;
    const key = keyOf(shown);
    const sent = stops.map((s, i) => ({
      kind: s.kind,
      id: s.kind === 'event' ? s.event._id : s.place._id,
      at: s.at,
      end: s.end ?? undefined,
      mode: i === 0 ? undefined : modeOf(i),
    }));
    const made = await create({ citySlug: slug, stops: sent, guestToken: guestToken(), name: firstName(me?.name) ?? (savedName().trim() || undefined) });
    rememberEvening(made);
    // Reshuffled while it was being saved: the link is for the evening before, not the one on the table now.
    if (tableKey.current !== key) return made;
    setToken(made);
    // A mode picked while it was being saved goes after it.
    sent.forEach((s, i) => {
      const mode = latestModes.current[i];
      if (mode && s.mode !== mode) sendMode(made, i, mode);
    });
    return made;
  };
  const act = (which: 'save' | 'share') => {
    setDoing(which);
    if (which === 'save') return run(make, t('surprise.savedToast'));
    const text = [t('surprise.shareHead'), ...stops.map((s) => `${formatTime(s.at)} ${spotOf(s).name}`)].join('\n');
    return run(
      async () => shareLink(`/a/${await make()}`, text),
      (how) => (how === 'copied' ? t('action.copied') : undefined),
    );
  };
  const sendMode = (saved: string, i: number, mode: Mode) =>
    setMode({ token: saved, index: i, mode, guestToken: guestToken() }).catch((e) => {
      haptic.error();
      setError(errorText(e));
    });
  const pickMode = (i: number, mode: Mode) => {
    setModes({ ...modes, [i]: mode });
    if (token) sendMode(token, i, mode);
  };
  // Text around the cards crossfades with the deal; it never moves.
  const fade = { opacity: dealt ? 1 : 0, transitionProperty: 'opacity' as const, transitionDuration: duration.small };

  return (
    <ThemedView style={{ flex: 1 }} onLayout={(e) => viewH.set(e.nativeEvent.layout.height)}>
      {/* The display title in the content is the page's title; the bar only carries the back button. */}
      <Stack.Screen options={{ headerTitle: noBarTitle }} />
      {/* Not `Page`: the deck needs the scroll offset, so the scroll view is Reanimated's. */}
      <Animated.ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...pageContent,
          // Room for the floating button (measured: it grows with the text size) so the last card can scroll above it.
          paddingBottom: single ? pageContent.paddingBottom : pageContent.paddingBottom + insets.bottom + space.md + barH,
        }}>
        <PageTitle title={tour ? t('surprise.heroTour') : t('surprise.evening')} />

        {/* One row that scrolls sideways, as the filter pills elsewhere (the native pills don't wrap). */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ gap: space.sm, alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: pillSlop }}>
          <MenuPill
            label={t('surprise.people', { count: groupSize })}
            active={groupSize !== GROUP.default}
            sections={[{ title: t('surprise.group'), options: GROUP.sizes.map((n) => ({ value: String(n), label: t('surprise.people', { count: n }) })) }]}
            selected={[String(groupSize)]}
            onSelect={(v) => setGroupSize(Number(v))}
          />
          <MenuPill
            label={t('surprise.budgetPill', { level: BUDGETS.find((b) => b.value === budget)!.label })}
            active={budget !== '2'}
            sections={[{ title: t('surprise.budget'), options: BUDGETS }]}
            selected={[budget]}
            onSelect={(v) => setBudget(v as '1' | '2' | '3')}
          />
          {hours.length > 0 || startAt !== undefined ? (
            <MenuPill
              label={startAt === undefined ? t('surprise.startNow') : t('surprise.startAt', { time: formatTime(startAt) })}
              active={startAt !== undefined}
              sections={[{ title: t('surprise.start'), options: [{ value: 'now', label: t('surprise.startNow') }, ...hours.map((ms) => ({ value: String(ms), label: formatTime(ms) }))] }]}
              selected={[startAt === undefined ? 'now' : String(startAt)]}
              onSelect={(v) => setStart(v === 'now' ? undefined : Number(v))}
            />
          ) : null}
          <MenuPill
            label={tour ? t('surprise.tour') : vibe ? t(`surprise.vibes.${vibe}`) : t('surprise.vibePill')}
            active={tour || !!vibe}
            sections={[
              {
                title: t('surprise.vibe'),
                options: [
                  { value: 'any', label: t('surprise.vibeAny') },
                  ...VIBES.map((v) => ({ value: v, label: t(`surprise.vibes.${v}`) })),
                  { value: 'tour', label: t('surprise.tour') },
                ],
              },
            ]}
            selected={[tour ? 'tour' : (vibe ?? 'any')]}
            onSelect={(v) => {
              setTour(v === 'tour');
              setVibe(v === 'tour' || v === 'any' ? undefined : (v as Vibe));
            }}
          />
        </ScrollView>

        {/* The table: the cards are its direct children, so their layout y is in the coordinates of `deckTop`. */}
        <View
          onLayout={(e) => tableY.set(e.nativeEvent.layout.y)}
          accessibilityLabel={dealt ? undefined : t('surprise.mixing')}
          accessibilityLiveRegion="polite"
          // A hand of single picks lies as close as feed cards; an evening's stops keep room for the legs between them.
          style={{ gap: single ? space.md : space.lg, minHeight: shuffle.deck.h + touchTarget }}>
          {shown === undefined ? null : shown === null ? (
            <Animated.View style={fade}>
              <Message
                icon="sleepy-bed"
                title={t('surprise.emptyTitle')}
                body={t('surprise.emptyBody')}
                action={
                  // Cut for the way home and nothing fits anymore: the way out is to drop the cut.
                  endBy !== undefined
                    ? { label: t('evening.stay'), onPress: () => setEndBy(undefined) }
                    : { label: t('surprise.toFeed'), onPress: goBack }
                }
              />
            </Animated.View>
          ) : (
            <>
              <Animated.View style={[{ gap: space.sm }, fade]} pointerEvents={dealt ? 'auto' : 'none'}>
                {single ? (
                  <>
                    <SectionHeader level="editorial" title={t('surprise.fewTitle')} />
                    <ThemedText tone="secondaryLabel">{t('surprise.fewBody')}</ThemedText>
                  </>
                ) : (
                  relaxed ? (
                    <Appear>
                      <Swap id={relaxed}>
                        <ThemedText tone="secondaryLabel">{relaxed}</ThemedText>
                      </Swap>
                    </Appear>
                  ) : null
                )}
              </Animated.View>
              {/* Keyed by seat, not by content: a card that is in the deck gets its new face there, unseen. */}
              {stops.map((stop, i) => (
                <Dealt key={i} phase={phase} index={i} count={stops.length} deckTop={deckTop} held={held.includes(i)}>
                  {/* The way here from the stop before travels with this card: gathered and dealt with it. */}
                  {single || i === 0 ? null : (
                    <LegRow
                      mode={modeOf(i)}
                      options={legs[i]}
                      arriveBy={stop.at}
                      late={arrived[i].late}
                      moved={arrived[i].at !== stop.at ? { n: i + 1, at: arrived[i].at } : undefined}
                      estimate={stop.leg}
                      from={spotOf(stops[i - 1]).at}
                      to={spotOf(stop).at}
                      onMode={(m) => pickMode(i, m)}
                    />
                  )}
                  {/* On the table, another setup cross-fades each seat's face in place. In the deck the id holds still, so
                      the new face is already there, unseen, when the card is dealt. */}
                  <Swap id={dealt || held.includes(i) ? `${idOf(stop)}-${stop.at}` : 'deck'} style={{ gap: space.xs }}>
                    {single ? null : (
                      <StopLabel
                        n={i + 1}
                        kind={stop.kind}
                        at={arrived[i].at}
                        // The last stop says when the evening ends, next to the last connection home below it.
                        until={stop === last && stop.end != null && (check?.kind === 'fits' || check?.kind === 'late') ? stop.end : undefined}
                        why={stop.why}
                        dealUntil={stop.dealUntil}
                        keep={{
                          on: kept.includes(idOf(stop)),
                          onPress: () => {
                            haptic.select();
                            const id = idOf(stop);
                            setKept(kept.includes(id) ? kept.filter((k) => k !== id) : [...kept, id]);
                          },
                        }}
                      />
                    )}
                    {stop.kind === 'event' ? <EventCard item={stop.event} age={age} /> : <PlaceCard item={stop.place} age={age} />}
                  </Swap>
                </Dealt>
              ))}
              <Animated.View style={[{ gap: space.lg }, fade]} pointerEvents={dealt ? 'auto' : 'none'}>
                {single && endBy === undefined ? null : <HomeLine hasHome={!!home} check={check} endBy={endBy} onEndBy={setEndBy} />}
                {/* "Wenig los": another hand is the least likely next step, so it waits under the picks instead of floating over them. */}
                {single ? <Button variant="tonal" icon="shuffle" label={t('surprise.reroll')} onPress={reshuffle} /> : null}
                {/* Quieter than "Neu mischen": tonal, side by side. Errors sit right above them. Not for "wenig los": those
                    picks are alternatives, not a sequence. */}
                {single ? null : (
                  <SaveShareRow
                    error={error}
                    saved={!!token}
                    saving={busy && doing === 'save'}
                    sharing={busy && doing === 'share'}
                    onSave={() => (token ? undefined : act('save'))}
                    onShare={() => act('share')}
                  />
                )}
              </Animated.View>
            </>
          )}
        </View>
      </Animated.ScrollView>
      <Deck phase={phase} cards={stops.length} top={deckY} />

      {/* The one brand-filled action, always in reach: an extended FAB, so it keeps its shadow on Android too. Pressing it mid-shuffle just shuffles on. */}
      {single ? null : (
        <Appear
          onLayout={(e) => setBarH(e.nativeEvent.layout.height)}
          style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: insets.bottom + space.md, alignItems: 'center', pointerEvents: 'box-none' }}>
          <Button icon="shuffle" label={t('surprise.reroll')} onPress={reshuffle} style={{ boxShadow: shadow.fab }} />
        </Appear>
      )}
    </ThemedView>
  );
}

/** The id a stop is kept by: its event's or its place's. */
const idOf = (s: { kind: 'event'; event: { _id: string } } | { kind: 'place'; place: { _id: string } }) => (s.kind === 'event' ? s.event._id : s.place._id);

/** Which evening this is (its stops and times), so a live update of the same one is told apart from a new one. */
// With `end`: an evening cut for the way home is another evening (unsaved again).
function keyOf(
  e: { stops: ({ kind: 'event'; at: number; end: number | null; event: { _id: string } } | { kind: 'place'; at: number; end: number | null; place: { _id: string } })[] } | null | undefined,
) {
  return e ? e.stops.map((s) => `${s.kind === 'event' ? s.event._id : s.place._id}@${s.at}-${s.end}`).join() : String(e);
}
