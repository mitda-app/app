import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import Animated, { useAnimatedRef, useDerivedValue, useReducedMotion, useScrollViewOffset, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import type { Mode, Vibe } from '@convex/lib/surprise';
import { CITY_TZ, MIN, NIGHT_CUT_H, wallClock } from '@convex/lib/time';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ActionBar } from '@/components/detail';
import { IconButton } from '@/components/icon-button';
import { MenuPill } from '@/components/menu-pill';
import { Appear, slide, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message, OfflineMessage, useOffline } from '@/components/screen-state';
import { EdgeMask, ScrollHint, useEdgeFade, useScrollHints } from '@/components/scroll-hint';
import { useGoBack } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useToast, useToastClearance } from '@/components/toast';
import { control, duration, shuffle, space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useWayHome } from '@/hooks/use-home';
import { useLegs } from '@/hooks/use-legs';
import { firstName, useMe } from '@/hooks/use-me';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { useShake } from '@/hooks/use-shake';
import { t } from '@/i18n';
import { useSignals } from '@/screens/crew';
import { EventCard, PlaceCard } from '@/screens/feed/event-card';
import { formatDay, formatTime } from '@/utils/format';
import { trackUse } from '@/utils/funnel';
import { guestToken, rememberEvening, rememberPlan, savedName } from '@/utils/guest';
import { queryClock } from '@/utils/clock';
import { haptic } from '@/utils/haptics';
import { errorCode, errorText } from '@/utils/manage-error';

import { Dealt, Deck, DECK_BLOCK, type Phase } from './deck';
import { HomeLine } from './home-line';
import { arrival, smartMode } from './legs';
import { dayOfStart, startDays, startHours, startOn } from './start';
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
const android = process.env.EXPO_OS === 'android';
const newSeed = () => Math.floor(Math.random() * 2 ** 31);
// The clock the evening is built on, in quarter hours: the query's args change four times an hour, not every second.
const QUARTER = 15 * MIN;

/**
 * "Überrasch mich" (docs/tech/SURPRISE_ME.md). The evening is the screen: under its title a row of pills (who,
 * budget, which day and from when, what for), each a menu; a change swaps the cards in place. The table holds one
 * evening, its stops as cards and the way between them as legs on a rail (./timeline.tsx), then "Merken". Pinned at the
 * bottom: "Das machen wir" (the evening becomes a yes/no for the group, `plans.createEvening`, and the share sheet
 * opens; closing it lands on the vote page) with "Neu mischen" beside it. A stop can be kept
 * ("Behalten"): it stays on the table through "Neu mischen" and the engine builds around it.
 * "Neu mischen" really shuffles: the cards gather into a deck, the deck riffles while the next evening loads, new cards
 * are dealt (./deck.tsx). Changing the setup swaps the cards in place. `?tour=1&start=<placeId>` is the Kneipentour
 * preset from a bar page.
 */
export function Surprise() {
  const params = useLocalSearchParams<{ tour?: string; start?: string }>();
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const signals = useSignals();
  const [barH, setBarH] = useState<number>(control.md);
  const reduce = useReducedMotion();
  const { age } = useAge();
  const [groupSize, setGroupSize] = useState(GROUP.default);
  const [budget, setBudget] = useState<'1' | '2' | '3'>('2');
  const [vibe, setVibe] = useState<Vibe>();
  // AGE.md: a known under-18 is not offered the Kneipentour; a tour link opens the ordinary evening for them.
  const minor = age !== undefined && age < 18;
  const [wantsTour, setTour] = useState(params.tour === '1');
  const tour = wantsTour && !minor;
  const [seed, setSeed] = useState(newSeed);
  // Kept stops (event or place ids): toggled on the table, sent with the next "Neu mischen" only, so a tap never
  // rebuilds the evening under the guest's thumb. `held`: the seats that stay put while the others are shuffled.
  const [kept, setKept] = useState<string[]>([]);
  const [keep, setKeep] = useState<string[]>();
  const [held, setHeld] = useState<number[]>([]);
  // Time moves on: started events drop out, passed start hours go. A new quarter swaps the cards in place.
  const now = queryClock(useNow(MIN), QUARTER);
  const { slug } = useCity();
  // "Wann geht's los?": a full hour tonight or on a later day, undefined = now. A chosen hour that has passed counts as now.
  const [start, setStart] = useState(() => startHours(Date.now(), CITY_TZ).initial);
  const startAt = start !== undefined && start > now ? start : undefined;
  // The day lives in the same pill: tonight, then the days the programme reaches (./start.ts).
  const days = startDays(now, CITY_TZ, useQuery(api.surprise.horizon, { citySlug: slug }));
  const day = dayOfStart(days, start, now, CITY_TZ);
  const tonight = day === days[0];
  const next: number | undefined = days[days.indexOf(day) + 1];
  const { hours } = startHours(now, CITY_TZ, day);
  // "Heute" and "Morgen" by name, then the weekday; before 06:00 the night that is still on is "Jetzt", as in the feed.
  const named = wallClock(now, CITY_TZ).h < NIGHT_CUT_H ? (['lateNight', 'tonight', 'tomorrow'] as const) : (['tonight', 'tomorrow'] as const);
  const dayName = (d: number, style: 'short' | 'long' = 'short') => {
    const name = named[days.indexOf(d)];
    return name ? t(`feed.range.${name}`) : formatDay(d, style);
  };
  // Getting home: the evening is cut to end by then (HomeLine's "Rechtzeitig heim"). Kept through "Neu mischen".
  const [endBy, setEndBy] = useState<number>();
  // Another day: the same hour there (19:00 from "Jetzt"). A cut for the way home was for the day before.
  const pickDay = (d: number) => {
    setEndBy(undefined);
    setStart(startOn(d, start, now, CITY_TZ));
  };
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
  // No connection and no answer for a while: the error with its retry instead of a deck that shuffles on (golden rule 12).
  const { offline, retry } = useOffline(built === undefined);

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
  const [modes, setModes] = useState<Record<number, Mode | undefined>>({});
  const [token, setToken] = useState<string>();
  // The vote made of it by "Das machen wir": pressing again opens the same one.
  const [planToken, setPlanToken] = useState<string>();
  if (built !== undefined && built !== shown && (phase === 'table' || shuffled)) {
    setShown(built);
    // A live update of the same evening keeps them; another evening starts unsaved, on the engine's modes.
    if (keyOf(built) !== keyOf(shown)) {
      setModes({});
      setToken(undefined);
      setPlanToken(undefined);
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
  // "Sonntag mischen": a day with too little on hands over to the next one.
  const mixDay = (d: number) => {
    pickDay(d);
    reshuffle();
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
  const check = last ? homeCheck(answer, last.end ?? last.at, Math.max(now, startAt ?? 0)) : undefined;
  const dealt = phase === 'table';
  const relaxed = shown && shown.relaxed.length > 0 ? t('surprise.relaxed', { list: shown.relaxed.map((r) => t(`surprise.relax.${r}`)).join(', ') }) : null;

  // "Merken" (convex/evenings.ts) makes the evening's own link once. Sharing is "Das machen wir" below.
  const create = useMutation(api.evenings.create);
  const setMode = useMutation(api.evenings.setMode);
  const me = useMe();
  const { busy, error, setError, run } = useRun();
  // The engine's times and the chosen ways, as both mutations take them.
  const sentStops = () =>
    stops.map((s, i) => ({
      kind: s.kind,
      id: s.kind === 'event' ? s.event._id : s.place._id,
      at: s.at,
      end: s.end ?? undefined,
      mode: i === 0 ? undefined : modeOf(i),
    }));
  const myName = () => firstName(me?.name) ?? (savedName().trim() || undefined);
  const make = async () => {
    if (token) return token;
    const key = keyOf(shown);
    const sent = sentStops();
    const made = await create({ citySlug: slug, stops: sent, guestToken: guestToken(), name: myName() });
    rememberEvening(made);
    // Reshuffled while it was being saved: the link is for the evening before, not the one on the table now.
    if (tableKey.current !== key) return made;
    setToken(made);
    // A mode picked while it was being saved goes after it.
    sent.forEach((s, i) => {
      const mode = latestModes.current[i];
      if (mode && s.mode !== mode) sendMode(made, i, mode, s.mode);
    });
    return made;
  };

  // "Das machen wir" (SURPRISE_ME.md "Output"): the evening as a yes/no vote (the planner's age goes with it, AGE.md
  // rule 5; a guest's plan is bound to the device), then the share sheet. Once that closes, the vote page: the screen
  // gets its focus back and moves on to it.
  const router = useRouter();
  const toast = useToast();
  const createPlan = useMutation(api.plans.createEvening);
  const [deciding, setDeciding] = useState(false);
  // Set before the first await: two taps in one frame both see the state above as false.
  const sending = useRef(false);
  const asked = useRef<{ token: string; left: boolean }>(undefined);
  useFocusEffect(
    useCallback(() => {
      const plan = asked.current;
      if (plan?.left) {
        asked.current = undefined;
        router.push({ pathname: '/v/[token]', params: { token: plan.token } });
      }
      return () => {
        if (asked.current) asked.current.left = true;
      };
    }, [router]),
  );
  const ask = (plan: string) => {
    asked.current = { token: plan, left: false };
    router.push({ pathname: '/share/[token]', params: { token: plan } });
  };
  const decide = async () => {
    // Mid-shuffle there is no evening to say yes to (the button is disabled then).
    if (!dealt || sending.current) return;
    if (planToken) return ask(planToken);
    const key = keyOf(shown);
    sending.current = true;
    setDeciding(true);
    try {
      const made = await createPlan({ citySlug: slug, stops: sentStops(), age, guestToken: guestToken(), name: myName() });
      rememberPlan(made);
      haptic.success();
      // Reshuffled while it was being made: that vote is in Pläne, the table has moved on.
      if (tableKey.current === key) {
        setPlanToken(made);
        ask(made);
      }
    } catch (e) {
      haptic.error();
      // A toast, as for a row action: the bar is pinned, the status line sits at the end of the list.
      toast.show(t(errorCode(e) === 'rate limited' ? 'plan.tooMany' : 'plan.error'));
    }
    // After the catch, not in a `finally`: the compiler skips a component with one.
    sending.current = false;
    setDeciding(false);
  };
  /** `before`: the pick to go back to when it could not be saved (unless the leg was picked again meanwhile). */
  const sendMode = (saved: string, i: number, mode: Mode, before?: Mode) =>
    setMode({ token: saved, index: i, mode, guestToken: guestToken() }).catch((e) => {
      setModes((m) => (m[i] === mode ? { ...m, [i]: before } : m));
      haptic.error();
      setError(errorText(e));
    });
  const pickMode = (i: number, mode: Mode) => {
    setModes((m) => ({ ...m, [i]: mode }));
    if (token) sendMode(token, i, mode, modes[i]);
  };
  // Text around the cards crossfades with the deal; it never moves.
  const fade = { opacity: dealt ? 1 : 0, transitionProperty: 'opacity' as const, transitionDuration: duration.small };
  // Only a built evening can be decided on: no bar while loading, on "wenig los", with nothing at all, or offline
  // (the table shows the error then, not the evening).
  const bar = !!shown && !single && !offline;
  useToastClearance(bar ? Math.max(0, barH - insets.bottom) : 0);
  // Shaking the phone is "Neu mischen" (a deck is shuffled by shaking it): whenever the button could be pressed, and
  // not while the evening is being sent off.
  useShake(reshuffle, !!shown && !offline && !deciding);
  const pills = useScrollHints();
  const pillsFade = useEdgeFade(pills.more);

  return (
    <ThemedView style={{ flex: 1 }} onLayout={(e) => viewH.set(e.nativeEvent.layout.height)}>
      {/* A subpage: its title is the native bar's. */}
      <Stack.Screen options={{ title: tour ? t('surprise.tour') : t('surprise.evening') }} />
      {/* Not `Page`: the deck needs the scroll offset, so the scroll view is Reanimated's. */}
      <Animated.ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...pageContent,
          // Room for the pinned bar (measured: it grows with the text size) so the last card can scroll above it.
          paddingBottom: bar ? pageContent.paddingBottom + barH : pageContent.paddingBottom,
        }}>
        {/* One row that scrolls sideways, as the filter pills elsewhere (the native pills don't wrap). Where it hides more
            it runs out softly towards a chevron, as the day strip does. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -space.lg }}>
          <EdgeMask more={pills.more}>
            <Animated.ScrollView
              {...pills.scroll}
              horizontal
              showsHorizontalScrollIndicator={false}
              fadingEdgeLength={pillsFade}
              contentContainerStyle={{ gap: space.sm, alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: pillSlop }}>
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
              {/* The day and the hour in one pill ("Sa. ab 19:00"): the day first, then the time; only tonight has "Jetzt". */}
              <MenuPill
                label={
                  startAt === undefined
                    ? t('surprise.startNow')
                    : tonight
                      ? t('surprise.startAt', { time: formatTime(startAt) })
                      : t('evening.startOn', { day: dayName(day), time: formatTime(startAt) })
                }
                active={startAt !== undefined}
                sections={[
                  // One day is no choice: the section is there only when the programme reaches further.
                  ...(days.length > 1 ? [{ options: days.map((d, i) => ({ value: `d${i}`, label: dayName(d) })) }] : []),
                  {
                    title: t('surprise.start'),
                    options: [...(tonight ? [{ value: 'now', label: t('surprise.startNow') }] : []), ...hours.map((ms) => ({ value: String(ms), label: formatTime(ms) }))],
                  },
                ]}
                selected={[`d${days.indexOf(day)}`, startAt === undefined ? 'now' : String(startAt)]}
                onSelect={(v) => (v.startsWith('d') ? pickDay(days[Number(v.slice(1))]) : setStart(v === 'now' ? undefined : Number(v)))}
              />
              <MenuPill
                label={tour ? t('surprise.tour') : vibe ? t(`surprise.vibes.${vibe}`) : t('surprise.vibePill')}
                active={tour || !!vibe}
                sections={[
                  {
                    title: t('surprise.vibe'),
                    options: [
                      { value: 'any', label: t('surprise.vibeAny') },
                      ...VIBES.map((v) => ({ value: v, label: t(`surprise.vibes.${v}`) })),
                      ...(minor ? [] : [{ value: 'tour', label: t('surprise.tour') }]),
                    ],
                  },
                ]}
                selected={[tour ? 'tour' : (vibe ?? 'any')]}
                onSelect={(v) => {
                  setTour(v === 'tour');
                  setVibe(v === 'tour' || v === 'any' ? undefined : (v as Vibe));
                }}
              />
            </Animated.ScrollView>
          </EdgeMask>
          <ScrollHint side="left" show={pills.more.left} />
          <ScrollHint side="right" show={pills.more.right} />
        </View>

        {/* The table: the cards are its direct children, so their layout y is in the coordinates of `deckTop`. */}
        <View
          onLayout={(e) => tableY.set(e.nativeEvent.layout.y)}
          accessibilityLabel={dealt || offline ? undefined : t('surprise.mixing')}
          accessibilityLiveRegion="polite"
          // A hand of single picks lies as close as feed cards; an evening's stops keep room for the legs between them.
          style={{ gap: single ? space.md : space.lg, minHeight: shuffle.deck.h + touchTarget }}>
          {offline ? (
            <Appear>
              <OfflineMessage onRetry={retry} />
            </Appear>
          ) : shown === undefined ? null : shown === null ? (
            <Animated.View style={fade}>
              <Message
                icon="sleepy-bed"
                title={tonight ? t('surprise.emptyTitle') : t('evening.emptyOn', { day: dayName(day, 'long') })}
                body={tonight ? t('surprise.emptyBody') : undefined}
                action={
                  // Cut for the way home and nothing fits anymore: the way out is to drop the cut. Else the next day, by name.
                  endBy !== undefined
                    ? { label: t('evening.stay'), onPress: () => setEndBy(undefined) }
                    : next !== undefined
                      ? { label: t('evening.mixDay', { day: dayName(next, 'long') }), onPress: () => mixDay(next) }
                      : { label: t('common.toFeed'), onPress: goBack }
                }
              />
            </Animated.View>
          ) : (
            <>
              <Animated.View style={[{ gap: space.sm }, fade]} pointerEvents={dealt ? 'auto' : 'none'}>
                {single ? (
                  <>
                    <SectionHeader level="editorial" title={tonight ? t('surprise.fewTitle') : t('evening.fewOn', { day: dayName(day, 'long') })} />
                    <ThemedText tone="secondaryLabel">{t('surprise.fewBody')}</ThemedText>
                    {next !== undefined ? (
                      <Button variant="tonal" icon="shuffle" label={t('evening.mixDay', { day: dayName(next, 'long') })} onPress={() => mixDay(next)} style={{ alignSelf: 'flex-start', marginTop: space.sm }} />
                    ) : null}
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
                    {stop.kind === 'event' ? <EventCard item={stop.event} age={age} signal={signals.events[stop.event._id]} /> : <PlaceCard item={stop.place} age={age} signal={signals.places[stop.place._id]} />}
                  </Swap>
                </Dealt>
              ))}
              <Animated.View style={[{ gap: space.lg }, fade]} pointerEvents={dealt ? 'auto' : 'none'}>
                {single && endBy === undefined ? null : <HomeLine hasHome={!!home} check={check} endBy={endBy} onEndBy={setEndBy} tonight={tonight} />}
                {/* "Wenig los": another hand is the least likely next step, so it waits under the picks instead of floating over them. */}
                {single ? <Button variant="tonal" icon="shuffle" label={t('surprise.reroll')} onPress={reshuffle} /> : null}
                {/* "Merken" alone: sharing is "Das machen wir" in the bar. Its error sits right above it. Not for "wenig los":
                    those picks are alternatives, not a sequence. */}
                {single ? null : (
                  <View style={{ gap: space.sm }}>
                    <StatusLine text={error} error />
                    <Animated.View layout={slide}>
                      <Button
                        variant="tonal"
                        icon={token ? 'saved' : 'save'}
                        label={t(token ? 'surprise.saved' : 'surprise.save')}
                        accessibilityState={{ checked: !!token }}
                        busy={busy}
                        onPress={() => (token ? undefined : run(make, t('surprise.savedToast')))}
                      />
                    </Animated.View>
                  </View>
                )}
              </Animated.View>
            </>
          )}
        </View>
      </Animated.ScrollView>
      <Deck phase={offline ? 'table' : phase} cards={stops.length} top={deckY} />

      {/* Pinned, always in reach: deciding is the main action once an evening is built, "Neu mischen" sits beside it
          (Android: in the toolbar next to the FAB, as an icon). Pressing "Neu mischen" mid-shuffle just shuffles on. */}
      {bar ? (
        <Appear onLayout={(e) => setBarH(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, pointerEvents: 'box-none' }}>
          <ActionBar bottom={insets.bottom}>
            {/* Not ready until the evening is dealt: greyed while the deck shuffles. */}
            <Button label={t('evening.decide')} busy={deciding} disabled={!dealt} onPress={decide} style={{ flex: 1 }} />
            {android ? (
              <IconButton icon="shuffle" label={t('surprise.reroll')} onPress={reshuffle} />
            ) : (
              <Button variant="tonal" icon="shuffle" label={t('surprise.reroll')} onPress={reshuffle} />
            )}
          </ActionBar>
        </Appear>
      ) : null}
    </ThemedView>
  );
}

/** The id a stop is kept by: its event's or its place's. */
const idOf = (s: { kind: 'event'; event: { _id: string } } | { kind: 'place'; place: { _id: string } }) => (s.kind === 'event' ? s.event._id : s.place._id);

/** Which evening this is (its stops and times), so a live update of the same one is told apart from a new one. */
// With `end`: an evening cut for the way home is another evening (unsaved again).
function keyOf(e: FunctionReturnType<typeof api.surprise.build> | undefined) {
  return e ? e.stops.map((s) => `${idOf(s)}@${s.at}-${s.end}`).join() : String(e);
}
