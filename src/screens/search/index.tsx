import { useMutation, useQuery } from 'convex/react';
import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { SearchBarCommands } from 'react-native-screens';

import { api } from '@convex/_generated/api';
import { labelHits, MIN_QUERY } from '@convex/lib/search';
import { HOUR, NIGHT_CUT_H } from '@convex/lib/time';
import { Section } from '@/components/form';
import { cardSurface, SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { Appear, fadeIn, fadeOut, slide } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message, OfflineMessage, useOffline, VisibleCenter } from '@/components/screen-state';
import { EdgeMask, ScrollHint, useEdgeFade, useScrollHints } from '@/components/scroll-hint';
import { ScreenTitle, TitledScreen, useTitleScroll } from '@/components/screen-title';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedView } from '@/components/themed-view';
import { useToastClearance } from '@/components/toast';
import { nativeTabBar, space, stagger, timelineRow, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNear } from '@/hooks/use-near';
import { useTabFocused, useTabUse } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { de } from '@/i18n/de';
import { useSignals } from '@/screens/crew';
import { useDesk } from '@/screens/desk';
import { CompactRow } from '@/screens/feed/compact-row';
import { FeedRow, type FeedItem, type FeedPlace } from '@/screens/feed/event-card';
import { kmIn, originOf, placeLabel, townIn, townsWithin, useFilters, useWhen } from '@/screens/feed/filters';
import { CATEGORIES, GROUP_KEYS, GROUPS, type Category, type Group } from '@/utils/categories';
import { formatDayLong, nightKey } from '@/utils/format';
import { countingOn } from '@/utils/counting';
import { trackUse } from '@/utils/funnel';
import { useFlag } from '@/utils/flags';

import { SearchField } from './field';
import { SearchIdle } from './idle';
import { rememberSearch } from './recents';

type Row = { key: string; event: FeedItem } | { key: string; place: FeedPlace } | { key: string; day: string } | { key: 'events' | 'places' } | /** The desk: the results that follow each other, as the compact rows of one card. */ { key: string; set: (FeedItem | FeedPlace)[] };
/** The desk's list column: results under one heading become one card of compact rows (as on Entdecken there). */
const fold = (rows: Row[]) =>
  rows.reduce<Row[]>((out, row) => {
    const item = 'event' in row ? row.event : 'place' in row ? row.place : undefined;
    const last = out.at(-1);
    if (item && last && 'set' in last) last.set.push(item);
    else out.push(item ? { key: `set:${row.key}`, set: [item] } : row);
    return out;
  }, []);

const TYPING_PAUSE = 250; // ms after the last key before the search runs
const MISS_REST = 2000; // ms without another letter before a search without a result counts
const told = new Set<string>(); // counted already, this app session
const os = process.env.EXPO_OS;
// Search reaches past this week, so a day says its date: "Freitag, 5. Dezember".

/** The events under a header per night, as the feed's timeline groups them (01:00 is still the evening before). */
function byDay(events: FeedItem[]): Row[] {
  let night = '';
  return events.flatMap((event) => {
    const key = nightKey(event.startsAt);
    const head = key === night ? [] : [{ key: `day-${(night = key)}`, day: formatDayLong(event.startsAt - NIGHT_CUT_H * HOUR) }];
    return [...head, { key: event._id, event }];
  });
}

/** A result row while the first results load, in the shape of `FeedRow`. */
function RowSkeleton() {
  return (
    <View style={{ ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }}>
      <Skeleton width={timelineRow.thumb} height={timelineRow.thumb} />
      <View style={{ flex: 1, gap: space.sm }}>
        <Skeleton width="75%" height={space.lg} />
        <Skeleton width="45%" height={space.md} />
      </View>
    </View>
  );
}

/**
 * Runs when something opens over the search (a result's page, its share sheet), not when another tab is picked: the
 * tab bar's selected tab is still this one then (as `useTabFocused` tells the two apart).
 */
function useOpenedOver(run: () => void) {
  const navigation = useNavigation();
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    const tab = navigation.getParent();
    let index = tab?.getState().index;
    const off = [
      navigation.addListener('focus', () => (index = tab?.getState().index)),
      navigation.addListener('blur', () => {
        if (tab?.getState().index === index) latest.current();
      }),
    ];
    return () => off.forEach((f) => f());
  }, [navigation]);
}

/**
 * The search tab: a name or a word finds every upcoming event and every place, whatever "Wann" and the
 * filters in Entdecken say. The category chips search on their own or narrow the text. It stays inside the region,
 * and inside the town or distance Entdecken is narrowed to (set there, not here).
 * Before anything is typed: `SearchIdle` (recent searches from this device, words to try).
 * iOS: the system's search field (`Stack.SearchBar`, in the tab bar on iOS 26) and the title at the top of the list.
 * Android and web: the same mould as every tab root (`TitledScreen`), the field pinned under the title as its control.
 * The keyboard waits for a tap there: opening the tab shows the chips and what they find, not a keyboard over them.
 */
export function Search() {
  const router = useRouter();
  useToastClearance(nativeTabBar);
  const { now } = useWhen();
  const { age } = useAge();
  const signals = useSignals();
  const chips = useScrollHints();
  const chipsFade = useEdgeFade(chips.more);
  const tabFocused = useTabFocused();
  useTabUse('tabSearch');
  const { scrollY, onScroll } = useTitleScroll();
  // Web: the query is in the address (?q=), so a reload or a shared link keeps it.
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [typed, setTyped] = useState(() => (os === 'web' && typeof q === 'string' ? q : ''));
  const [text, setText] = useState(typed.trim());
  // A group's chip searches the whole group; the row under it narrows to one of its categories.
  const [group, setGroup] = useState<Group>();
  const [category, setCategory] = useState<Category>();
  const categories = category ? [category] : group ? [...GROUPS[group]] : undefined;
  useEffect(() => {
    const id = setTimeout(() => setText(typed.trim()), TYPING_PAUSE);
    return () => clearTimeout(id);
  }, [typed]);
  useEffect(() => {
    if (os === 'web') router.setParams({ q: text || undefined });
  }, [text, router]);

  const active = text.length >= MIN_QUERY || categories !== undefined;
  // "Musik" finds music events: the labels are translated here, so the server gets the categories they name (in the
  // app's language and in German, the language of the entries), and apart those a typo away ("cafee").
  const labels = labelHits(text.length >= MIN_QUERY ? text : '', CATEGORIES.map((c) => [c, [t(`category.${c}`), de.category[c]]] as const));
  const { slug, city } = useCity();
  // Where Entdecken is narrowed to, as `useFeed` sends it: one town, or the towns of a distance step.
  const filters = useFilters();
  const { from } = useNear();
  const km = kmIn(filters, slug);
  const scope = { citySlug: slug, town: townIn(filters, slug), towns: km !== undefined && city ? townsWithin(city, originOf(city, from), km) : undefined };
  const narrowedTo = placeLabel(filters, { slug, city });
  const found = useQuery(api.search.find, active ? { ...scope, now, text, categories, labelHits: labels.exact, labelTypos: labels.typos } : 'skip');
  // A search was run, not just the tab opened (`trackUse`: once per session).
  useEffect(() => {
    if (active) trackUse('search', slug);
  }, [active, slug]);
  // The whole region has nothing for these words: counted once the typing has rested, so we see what is missing
  // (docs/tech/RANKING.md "Searches without a result"). Never while "Nutzung mitzählen" is off.
  const missesOn = useFlag('searchMisses');
  const missed = useMutation(api.search.missed);
  const nothing = !!found && !found.events.length && !found.places.length && text.length >= MIN_QUERY && !categories && !narrowedTo;
  useEffect(() => {
    if (!missesOn || !nothing || told.has(text) || !countingOn()) return;
    const id = setTimeout(() => {
      told.add(text);
      missed({ citySlug: slug, text }).catch(() => {});
    }, MISS_REST);
    return () => clearTimeout(id);
  }, [missesOn, nothing, text, slug, missed]);
  // The last results stay up while the next ones load, so typing doesn't blink.
  const kept = useKept(found, active);
  // No connection for a while: the error with its retry, not the skeleton or the answer to other words (golden rule 12).
  const { offline, retry } = useOffline(active && found === undefined);
  const results = offline ? undefined : kept;
  // A search counts as one worth keeping once a result of it was opened, never per keystroke.
  useOpenedOver(() => {
    if (text.length >= MIN_QUERY && found && found.events.length + found.places.length > 0) rememberSearch(text);
  });
  // A recent search or an idea: in the field and searched at once, without the typing pause.
  const bar = useRef<SearchBarCommands>(null);
  const pick = (words: string) => {
    setTyped(words);
    setText(words);
    // iOS: the system field holds its own text; the keyboard gives way to the results.
    bar.current?.setText(words);
    bar.current?.blur();
  };

  // One list like Entdecken: a heading per kind, then the feed's compact rows (a name is what people scan for here). Keys are the ids, so a card that survives the next
  // letter stays where it is and only the new ones arrive.
  const desk = useDesk();
  const flat: Row[] = results
    ? [
        ...(results.events.length > 0 ? [{ key: 'events' as const }] : []),
        ...byDay(results.events),
        ...(results.places.length > 0 ? [{ key: 'places' as const }] : []),
        ...results.places.map((place) => ({ key: place._id, place })),
      ]
    : [];
  const rows = desk ? fold(flat) : flat;
  const state = !active ? 'idle' : offline ? 'offline' : results === undefined ? 'loading' : 'empty';
  // The rows of the first results arrive (stagger); a row a later letter brings only fades in.
  const [arrived, setArrived] = useState<ReadonlySet<string>>();
  if (!rows.length !== !arrived) setArrived(rows.length ? new Set(rows.map((r) => r.key)) : undefined);

  // `pinned`: Android and web, the room the pinned title and field leave (`TitledScreen`).
  const list = (pinned?: number) => (
    <Animated.FlatList
      data={rows}
      onScroll={pinned === undefined ? undefined : onScroll}
      // Android: no overscroll stretch, which would pull the content away from the title drawn over it.
      overScrollMode="never"
      scrollEventThrottle={16}
      keyExtractor={(row) => row.key}
      // Cards that survive the next letter slide to their new place.
      itemLayoutAnimation={slide}
      renderItem={({ item, index }) => {
        const first = !arrived || arrived.has(item.key);
        // Only the top rows, which the list keeps mounted: nothing fades in while scrolling (MOTION.md §7).
        const top = index + 1 < stagger.max;
        return (
          // A card the next letter adds or drops: a plain crossfade, no stagger per keystroke.
          <Animated.View entering={first || !top ? undefined : fadeIn} exiting={top ? fadeOut : undefined}>
            <StaggerIn index={first ? index + 1 : stagger.max} play={tabFocused}>
              {'set' in item ? (
                <View style={{ paddingTop: space.sm }}>
                  <Section>
                    {item.set.map((x) => (
                      <CompactRow key={x._id} item={x} age={age} when="time" signal={signals.events[x._id] ?? signals.places[x._id]} />
                    ))}
                  </Section>
                </View>
              ) : 'event' in item ? (
                <FeedRow item={item.event} age={age} signal={signals.events[item.event._id]} />
              ) : 'place' in item ? (
                <FeedRow item={item.place} age={age} signal={signals.places[item.place._id]} />
              ) : 'day' in item ? (
                <View style={{ paddingTop: space.sm }}>
                  <SectionHeader title={item.day} />
                </View>
              ) : (
                <View style={{ paddingTop: index === 0 ? 0 : space.lg }}>
                  <SectionHeader level="editorial" title={t(`filter.${item.key as 'events' | 'places'}`)} />
                </View>
              )}
            </StaggerIn>
          </Animated.View>
        );
      }}
      ListHeaderComponent={
        <View style={{ gap: space.lg }}>
          {/* The tab's title, like every tab root (owner, 2026-11-27): simply there, and it scrolls away with the list. */}
          {pinned === undefined ? <ScreenTitle lines={2}>{t('search.hero')}</ScreenTitle> : null}
          {/* Opening the tab: the chips arrive first, then what is below them (same move as the cards). */}
          <StaggerIn index={0} play={tabFocused}>
            {/* Bleed to the screen edge so the chips scroll under it, aligned with the content edge at rest. Where the row
                hides more (the place kinds come last) it runs out softly with a chevron, never a chip cut mid-word. */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -space.lg }}>
              <EdgeMask more={chips.more}>
                <Animated.ScrollView
                  {...chips.scroll}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  accessibilityLabel={t('filter.category')}
                  fadingEdgeLength={chipsFade}
                  contentContainerStyle={{
                    gap: space.sm,
                    paddingHorizontal: space.lg,
                    alignItems: 'center',
                  }}>
                  {GROUP_KEYS.map((g) => (
                    <Chip
                      key={g}
                      category={GROUPS[g][0]}
                      label={t(`group.${g}`)}
                      selected={group === g}
                      onPress={() => {
                        setGroup(group === g ? undefined : g);
                        setCategory(undefined);
                      }}
                    />
                  ))}
                </Animated.ScrollView>
              </EdgeMask>
              <ScrollHint side="left" show={chips.more.left} />
              <ScrollHint side="right" show={chips.more.right} />
            </View>
          </StaggerIn>
          {group && GROUPS[group].length > 1 ? (
            <Appear key={group}>
              <View accessibilityLabel={t(`group.${group}`)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {GROUPS[group].map((c) => (
                  <Chip key={c} category={c} label={t(`category.${c}`)} selected={category === c} onPress={() => setCategory(category === c ? undefined : c)} />
                ))}
              </View>
            </Appear>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        state === 'idle' ? (
          // Rows to tap, so from the top under the chips: nothing moves when a group arrives.
          <StaggerIn index={1} play={tabFocused}>
            <SearchIdle scope={scope} onPick={pick} />
          </StaggerIn>
        ) : (
          // Keyed by state, so one fades out as the next fades in. Centred between the chips and the field on the keyboard.
          <VisibleCenter aboveKeyboard={touchTarget + space.md}>
            <StaggerIn index={1} play={tabFocused}>
              <Appear key={state}>
                {state === 'offline' ? (
                  <OfflineMessage onRetry={retry} />
                ) : state === 'loading' ? (
                  <View style={{ gap: space.md }}>
                    {/* The heading's room, so the rows don't move down when the results come. */}
                    <Skeleton width="40%" height={space.xl} />
                    <RowSkeleton />
                    <RowSkeleton />
                    <RowSkeleton />
                  </View>
                ) : (
                  <Message
                    icon="kitten-lamp"
                    title={t('search.emptyTitle')}
                    body={narrowedTo ? `${t('search.empty')} ${t('search.emptyIn', { place: narrowedTo })}` : t('search.empty')}
                    action={{
                      label: t('common.toFeed'),
                      onPress: () => router.navigate('/'),
                    }}
                  />
                )}
              </Appear>
            </StaggerIn>
          </VisibleCenter>
        )
      }
      // iOS: the list starts under the (empty) bar, so the display title is clear of the bar's scroll edge effect at rest.
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        ...pageContent,
        gap: space.md,
        paddingTop: pinned ?? space.sm,
      }}
    />
  );

  return os === 'ios' ? (
    <ThemedView style={{ flex: 1 }}>
      <Stack.SearchBar
        ref={bar}
        autoFocus
        placeholder={t('search.placeholder')}
        autoCapitalize="none"
        hideWhenScrolling={false}
        // The bar stays while the field is active, so the content below doesn't jump up.
        hideNavigationBar={false}
        onChangeText={(e) => setTyped(e.nativeEvent.text)}
        onCancelButtonPress={() => setTyped('')}
        onClose={() => setTyped('')}
      />
      {list()}
    </ThemedView>
  ) : (
    <TitledScreen title={t('search.hero')} below={<SearchField value={typed} onChangeText={setTyped} />} scrollY={scrollY}>
      {(inset) => list(inset.scrollTop)}
    </TitledScreen>
  );
}
