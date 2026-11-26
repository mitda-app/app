import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, ReduceMotion, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import { isPick, rank, type Reason } from '@convex/lib/rank';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { DayStrip } from '@/components/day-strip';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Rail } from '@/components/rail';
import { Message } from '@/components/screen-state';
import { TitledScreen } from '@/components/screen-title';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { WavingHand } from '@/components/waving-hand';
import { duration, iconSize, railCard, space, stagger } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { firstName, useMe } from '@/hooks/use-me';
import { useTabFocused } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { useSignals } from '@/screens/crew';
import { DropTeaser, useDrop } from '@/screens/drop';
import { ageCardDismissed, dismissAgeCard } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { usePlanTray } from '@/utils/plan-tray';
import { pull } from '@/utils/pull';

import { AgeCard } from './age-card';
import { FeedRow, FeedSkeleton, LeadCard, PickCard, reasonText, teaserFor, type FeedItem, type FeedPlace } from './event-card';
import { FLAGS, dateLabel, dayOptions, filterLabels, heroTitle, pickRange, resetFilters, timeGroup } from './filters';
import { PlanBar } from './plan-bar';
import { RAIL_MAX, useFeed } from './use-feed';

type Ranked = { score: number; reason: Reason };
/** The page, top to bottom. Everything is a row of one list, so the timeline (every event of the day) stays virtualized. */
type Row =
  | { type: 'context' }
  /** `item` null: the Wochenend-Drop leads. */
  | { type: 'lead'; item: FeedItem | null }
  | { type: 'picks'; items: FeedItem[]; askAge: boolean }
  | { type: 'age' }
  | { type: 'deals'; items: (FeedItem | FeedPlace)[] }
  /** Nothing on in this range: one line saying so. */
  | { type: 'note' }
  /** Tomorrow's events, on a night with none. */
  | { type: 'soon'; items: FeedItem[] }
  | { type: 'surprise' }
  | { type: 'header'; title: string }
  | { type: 'group'; title: string }
  | { type: 'row'; item: FeedItem | FeedPlace }
  | { type: 'places'; items: FeedPlace[]; noEvents: boolean }
  | { type: 'empty' };

// The "Für dich" rail: the best of the day next to the lead. With the age card it is a rail from one pick on.
const PICKS_MAX = 6;
const RAIL_MIN = 2;

/** Room above a row: blocks stand apart, the rows of the timeline sit close under their group. */
// The blocks that arrive (MOTION.md §3). By type, not only by index, so a timeline row never remounts when a block above it goes.
const HEAD = new Set<Row['type']>(['context', 'lead', 'picks', 'age', 'deals', 'note', 'soon', 'surprise', 'empty']);
const ABOVE: Record<Row['type'], number> = {
  context: 0,
  lead: space.md,
  picks: space.xl,
  age: space.xl,
  deals: space.xl,
  note: space.md,
  soon: space.lg,
  surprise: space.xl,
  header: space.xxl,
  group: space.lg,
  row: space.sm,
  places: space.xxl,
  empty: 0,
};

const os = process.env.EXPO_OS;
// Loading → content: the skeleton fades out over what arrives (MOTION.md §3). Opacity only, so it stays under Reduce Motion.
const skeletonOut = FadeOut.duration(duration.image).reduceMotion(ReduceMotion.Never);

/**
 * Discover, an edited front page. Pinned: the title names the day, the day strip picks it, one button opens the filters.
 * Below: one context line, a lead, the picks ("for you"), the group deals, Überrasch mich, then every event of the day
 * by start time as one kind of row ("by time"), and the places that always work.
 */
export function Feed() {
  const { range, now, filters, events, places, next, loading: feedLoading, count } = useFeed();
  const { kind } = filters;
  const planOpen = usePlanTray().length > 0;
  const me = useMe();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const name = firstName(me?.name);
  const { age } = useAge();
  const signals = useSignals();
  const [ageCardGone, setAgeCardGone] = useState(ageCardDismissed);
  // Not while the account is still loading: its answer may be on the way.
  const askAge = me !== undefined && age === undefined && !ageCardGone;
  // This week's Wochenend-Drop leads the page when there is one. Waited for, so the lead doesn't swap after the page is up.
  const drop = useDrop();
  const loading = feedLoading || drop === undefined;
  // Rain tonight: the places (indoor first) become the "Regenplan".
  const weather = useQuery(api.weather.tonight, { citySlug: 'chemnitz', now });

  const labels = filterLabels(filters);
  const filtered = labels.length > 0;
  const filterKey = [range, kind, filters.category, ...FLAGS.filter((f) => filters.flags[f])].join();
  const tabFocused = useTabFocused();
  const reset = () => {
    haptic.select();
    resetFilters();
  };

  // Convex keeps the data live; a pull moves "now" forward so the time windows and weather catch up.
  // The spinner belongs to that one load: a later filter or range change doesn't bring it back.
  const [pulledFor, setPulledFor] = useState<string>();
  const pulls = useRef<number[]>([]);
  // The easter egg: pull too often and the hand waves at you. The number re-triggers the wave.
  const [eager, setEager] = useState(0);
  useEffect(() => {
    if (!eager) return;
    const id = setTimeout(() => setEager(0), 5000);
    return () => clearTimeout(id);
  }, [eager]);
  const refresh = () => {
    const r = pull(pulls.current, Date.now());
    pulls.current = r.times;
    if (r.eager) {
      setEager((n) => n + 1);
      haptic.wave();
    }
    setPulledFor(`${filterKey}:${pickRange(range)}`);
  };

  // What we know about the viewer (docs/tech/RANKING.md). "Everything" as interest says nothing, like a guest.
  const interests = me && !me.allInterests && me.interests?.length ? me.interests : undefined;
  const personal = age !== undefined || interests !== undefined;
  const scores = useMemo(() => {
    const viewer = { age, interests };
    const map = new Map<string, Ranked>();
    for (const e of events ?? []) map.set(e._id, rank({ ...e, deal: !!e.deal, crew: !!signals.events[e._id]?.length }, viewer));
    for (const p of places ?? []) map.set(p._id, rank({ ...p, deal: !!p.deal, crew: !!signals.places[p._id]?.length }, viewer));
    return map;
  }, [events, places, age, interests, signals]);
  const reasonOf = (id: string) => reasonText(scores.get(id)?.reason);

  const hasDrop = !!drop;
  const rainPlan = weather?.kind === 'bad';
  const dealsOnly = !!filters.flags.deals;
  const rows = useMemo<Row[]>(() => {
    if (loading) return [];
    const e = events ?? [];
    const p = places ?? [];
    const dropLead: Row[] = hasDrop ? [{ type: 'lead', item: null }] : [];
    if (e.length === 0 && p.length === 0) return [...dropLead, { type: 'empty' }];

    // Best first; equal scores keep the server's order (by time).
    const score = (id: string) => scores.get(id)?.score ?? 1;
    const ranked = [...e].sort((a, b) => score(b._id) - score(a._id));
    const top = hasDrop ? undefined : ranked[0];
    const picks = ranked.filter((x) => x !== top && isPick(x, score(x._id))).slice(0, PICKS_MAX);
    // With the filter on, every event has a deal: the rail would repeat the timeline.
    const deals = dealsOnly ? [] : e.filter((x) => teaserFor(x.deal, age)?.firstTier).slice(0, RAIL_MAX);

    const list: Row[] = [{ type: 'context' }, ...dropLead];
    if (e.length === 0 && kind !== 'places') {
      // Nothing on (late, or a quiet day): the places carry the page as the full list, with tomorrow and the deals on top.
      const placeDeals = dealsOnly ? [] : p.filter((x) => teaserFor(x.deal, age)?.firstTier).slice(0, RAIL_MAX);
      list.push({ type: 'note' });
      if (next?.length) list.push({ type: 'soon', items: next.slice(0, RAIL_MAX) });
      if (placeDeals.length >= RAIL_MIN) list.push({ type: 'deals', items: placeDeals });
      list.push({ type: 'surprise' }, { type: 'header', title: t(rainPlan ? 'feed.rainPlan' : 'feed.placesTitle') });
      for (const place of p) list.push({ type: 'row', item: place });
      return list;
    }
    if (top) list.push({ type: 'lead', item: top });
    if (picks.length > 0 && picks.length + (askAge ? 1 : 0) >= RAIL_MIN) list.push({ type: 'picks', items: picks, askAge });
    // No rail to end: the age question stands on its own.
    else if (askAge) list.push({ type: 'age' });
    if (deals.length >= RAIL_MIN) list.push({ type: 'deals', items: deals });
    list.push({ type: 'surprise' });
    if (e.length > 0) {
      list.push({ type: 'header', title: t(`feed.timeline.${range === 'tonight' || range === 'weekend' ? range : 'day'}`) });
      let group = '';
      for (const event of e) {
        const g = timeGroup(range, event.startsAt);
        if (g !== group) list.push({ type: 'group', title: (group = g) });
        list.push({ type: 'row', item: event });
      }
    }
    if (p.length > 0 && kind === 'places') {
      // Only places asked for: they are the list, as rows.
      list.push({ type: 'header', title: t(rainPlan ? 'feed.rainPlan' : 'feed.placesTitle') });
      for (const place of p) list.push({ type: 'row', item: place });
    } else if (p.length > 0) list.push({ type: 'places', items: p.slice(0, RAIL_MAX), noEvents: false });
    return list;
  }, [loading, events, places, next, kind, range, age, askAge, hasDrop, rainPlan, dealsOnly, scores]);

  // How far the page is scrolled, on the UI thread: the lead's picture drifts with it. iOS rests at minus the status bar.
  const scrollY = useSharedValue(0);
  const restOffset = os === 'ios' ? insets.top : 0;
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y + restOffset);
  });

  const dismissAge = () => {
    dismissAgeCard();
    setAgeCardGone(true);
  };

  // New filters, new rows: they mount fresh, so the first ones arrive again. The context line stays put.
  const keyOf = (row: Row) =>
    row.type === 'context' ? row.type : `${filterKey}:${row.type}:${'item' in row && row.item ? row.item._id : 'title' in row ? row.title : ''}`;

  const render = (row: Row) => {
    switch (row.type) {
      case 'context':
        return (
          <View style={{ gap: space.sm }}>
            {eager ? (
              <Appear>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} accessibilityLiveRegion="polite">
                  <WavingHand size={iconSize.hero} wave={eager} />
                  <ThemedText variant="subhead" tone="secondaryLabel" style={{ flex: 1 }}>
                    {t('feed.eagerPull')}
                  </ThemedText>
                </View>
              </Appear>
            ) : null}
            {/* Date · weather · how much there is. The weather is tonight's, so only tonight shows it. */}
            <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
              {[
                dateLabel(range, now),
                weather && range === 'tonight' ? t('feed.weather', { temp: weather.temp, what: t(`feed.weatherKind.${weather.kind}`) }) : null,
                count === undefined ? null : t('feed.count', { count }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </ThemedText>
            {filtered ? (
              <Appear>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <ThemedText variant="label" numberOfLines={2} style={{ flex: 1 }}>
                    {labels.join(' · ')}
                  </ThemedText>
                  <Button variant="plain" label={t('filter.reset')} onPress={reset} />
                </View>
              </Appear>
            ) : null}
          </View>
        );
      case 'lead':
        return row.item ? (
          <LeadCard item={row.item} age={age} reason={reasonOf(row.item._id)} signal={signals.events[row.item._id]} scrollY={scrollY} />
        ) : (
          <DropTeaser />
        );
      case 'picks':
        return (
          <View style={{ gap: space.sm }}>
            {/* Without anything known about the viewer it is honest about that: "Empfohlen". */}
            <SectionHeader level="editorial" title={t(personal ? 'feed.picks.forYou' : 'feed.picks.recommended')} />
            <Rail>
              {row.items.map((pick, i) => (
                <StaggerIn key={pick._id} index={i} play={tabFocused}>
                  <PickCard item={pick} age={age} reason={reasonOf(pick._id)} signal={signals.events[pick._id]} />
                </StaggerIn>
              ))}
              {row.askAge ? (
                <Appear style={{ width: railCard }}>
                  <AgeCard compact onDismiss={dismissAge} />
                </Appear>
              ) : null}
            </Rail>
          </View>
        );
      case 'age':
        return (
          <Appear>
            <AgeCard onDismiss={dismissAge} />
          </Appear>
        );
      case 'deals':
        return (
          <Appear style={{ gap: space.sm }}>
            <SectionHeader level="editorial" title={t('feed.dealsTitle')} />
            <Rail>
              {row.items.map((item, i) => (
                <StaggerIn key={item._id} index={i} play={tabFocused}>
                  <PickCard item={item} age={age} signal={signals.events[item._id] ?? signals.places[item._id]} />
                </StaggerIn>
              ))}
            </Rail>
          </Appear>
        );
      case 'note':
        return <ThemedText tone="secondaryLabel">{t(range === 'tonight' ? 'feed.noEventsTonight' : 'feed.noEvents')}</ThemedText>;
      case 'soon':
        return (
          <Appear style={{ gap: space.sm }}>
            <SectionHeader level="editorial" title={t('feed.soonTitle')} accessory={<Button variant="plain" label={t('feed.soonAll')} onPress={() => pickRange('tomorrow')} />} />
            <Rail>
              {row.items.map((event, i) => (
                <StaggerIn key={event._id} index={i} play={tabFocused}>
                  <PickCard item={event} age={age} reason={reasonOf(event._id)} signal={signals.events[event._id]} />
                </StaggerIn>
              ))}
            </Rail>
          </Appear>
        );
      case 'surprise':
        return (
          <Section>
            <ListRow accessibilityRole="link" icon="drop" title={t('feed.surpriseAsk')} subtitle={t('feed.surprise')} onPress={() => router.push('/surprise' as Href)} />
          </Section>
        );
      case 'header':
        return <SectionHeader level="editorial" title={row.title} />;
      case 'group':
        return <SectionHeader title={row.title} />;
      case 'row':
        return <FeedRow item={row.item} age={age} />;
      case 'places':
        return (
          <View style={{ gap: space.sm }}>
            {row.noEvents ? <ThemedText tone="secondaryLabel">{t('feed.noEvents')}</ThemedText> : null}
            <SectionHeader level="editorial" title={t(rainPlan ? 'feed.rainPlan' : 'feed.placesTitle')} />
            <Rail>
              {row.items.map((place) => (
                // The wrapper takes the rail's height, the card fills it (as `StaggerIn` does in the rails above).
                <View key={place._id}>
                  <PickCard item={place} age={age} reason={reasonOf(place._id)} signal={signals.places[place._id]} />
                </View>
              ))}
            </Rail>
          </View>
        );
      case 'empty':
        return (
          <Message
            icon={filtered ? 'empty' : 'hand'}
            title={t('feed.emptyTitle')}
            body={filtered ? t('feed.emptyFiltered') : range === 'tonight' ? t('feed.emptyTonight') : range === 'weekend' ? t('feed.empty') : t('feed.emptyOther')}
            action={
              filtered
                ? { label: t('feed.resetFilters'), onPress: reset }
                : range === 'tonight'
                  ? { label: t('feed.showWeekend'), onPress: () => pickRange('weekend') }
                  : undefined
            }
          />
        );
    }
  };

  return (
    <TitledScreen
      title={heroTitle(range, now, name)}
      accessory={
        <IconButton
          variant="plain"
          // Filled while something is filtered. Monochrome either way: icons on the glass bar carry no tint (PLATFORMS.md).
          icon={filtered ? 'filterOn' : 'filter'}
          iconSize="button"
          label={filtered ? t('filter.openCount', { count: labels.length }) : t('filter.open')}
          onPress={() => router.push('/filter' as Href)}
        />
      }
      below={<DayStrip options={dayOptions(now)} value={range} onChange={pickRange} label={t('feed.rangeLabel')} />}>
      {(inset) => (
        <>
          <Animated.FlatList
            data={rows}
            keyExtractor={keyOf}
            renderItem={({ item, index }) => (
              <View style={{ paddingTop: index === 0 ? 0 : ABOVE[item.type] }}>
                {/* Only the first blocks arrive (MOTION.md §3); the timeline's rows are simply there. */}
                {index < stagger.max && HEAD.has(item.type) ? (
                  <StaggerIn index={index} play={tabFocused}>
                    {render(item)}
                  </StaggerIn>
                ) : (
                  render(item)
                )}
              </View>
            )}
            // DWD terms: credit the source wherever its data changes what people see.
            ListFooterComponent={
              weather && rows[0]?.type === 'context' ? (
                <ThemedText variant="caption" tone="tertiaryLabel" style={{ paddingTop: space.xl }}>
                  {t('feed.weatherSource')}
                </ThemedText>
              ) : undefined
            }
            onScroll={onScroll}
            scrollEventThrottle={16}
            // The spinner starts below the pinned title, not under it.
            refreshControl={<RefreshControl refreshing={loading && pulledFor === `${filterKey}:${now}`} onRefresh={refresh} progressViewOffset={inset.scrollTop} />}
            contentInsetAdjustmentBehavior="automatic"
            contentContainerStyle={{
              ...pageContent,
              gap: 0,
              paddingTop: inset.scrollTop,
              // Room for the plan bar so the last row can scroll above it.
              paddingBottom: pageContent.paddingBottom + (planOpen ? space.xxxl : 0),
            }}
          />
          {loading ? (
            <Animated.View exiting={skeletonOut} pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
              <View style={{ ...pageContent, paddingTop: inset.top }}>
                <FeedSkeleton />
              </View>
            </Animated.View>
          ) : null}
          <PlanBar />
        </>
      )}
    </TitledScreen>
  );
}
