import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View, type FlatList } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { pickRail, rank, type Ranked, type Reason, type Viewer } from '@convex/lib/rank';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { LinkCard, type LinkCardData } from '@/components/link-card';
import { Appear, slide, Swap, useFadeThrough } from '@/components/motion';
import { PlacesHeader } from '@/components/near';
import { pageContent } from '@/components/page';
import { Rail } from '@/components/rail';
import { Illustration, Message, VisibleCenter } from '@/components/screen-state';
import { TitledScreen, useTitleScroll } from '@/components/screen-title';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { WavingHand } from '@/components/waving-hand';
import { iconSize, railCard, shift, space, stagger } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { firstName, useMe } from '@/hooks/use-me';
import { useNear } from '@/hooks/use-near';
import { openedBefore } from '@/hooks/use-seen';
import { useTabFocused } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { useSignals } from '@/screens/crew';
import { DropTeaser, useDrop } from '@/screens/drop';
import { ageCardDismissed, dismissAgeCard } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { trackPickOpen, trackPicksShown } from '@/utils/funnel';
import { byNearest, metersTo, type Site } from '@/utils/near';
import { usePlanTray } from '@/utils/plan-tray';
import { pull } from '@/utils/pull';

import { AgeCard } from './age-card';
import { FeedRow, FeedSkeleton, LeadCard, PickCard, reasonText, teaserFor, type FeedItem, type FeedPlace } from './event-card';
import { FLAGS, RANGES, filterLabels, heroTitle, pickRange, resetFilters, timeGroup, townIn } from './filters';
import { PlanBar } from './plan-bar';
import { WelcomeCard } from './welcome-card';
import { DayBar } from './day-bar';
import { RAIL_MAX, useFeed } from './use-feed';
import { openWhy } from './why-sheet';

/** The page, top to bottom. Everything is a row of one list, so the timeline (every event of the day) stays virtualized. */
type Row =
  | { type: 'context' }
  /** `item` null: the Wochenend-Drop leads. */
  | { type: 'lead'; item: FeedItem | null }
  | { type: 'picks'; items: { item: FeedItem; reason: Reason }[]; askAge: boolean }
  | { type: 'age' }
  | { type: 'deals'; items: (FeedItem | FeedPlace)[] }
  /** Nothing on in this range: one line saying so. */
  | { type: 'note' }
  /** Tomorrow's events, on a night with none. */
  | { type: 'soon'; items: FeedItem[] }
  | { type: 'surprise' }
  /** "Aus Chemnitz": press and posts admins put in the feed (docs/tech/LINKS.md). */
  | { type: 'links'; items: LinkCardData[] }
  /** `places`: the heading of the places, which offers "In der Nähe". */
  | { type: 'header'; title: string; places?: boolean }
  | { type: 'group'; title: string }
  | { type: 'row'; item: FeedItem | FeedPlace }
  | { type: 'places'; items: FeedPlace[] }
  | { type: 'empty' };

// The "Für dich" rail: the best of the day next to the lead. With the age card it is a rail from one pick on.
const PICKS_MAX = 6;
const RAIL_MIN = 2;

/** Room above a row: blocks stand apart, the rows of the timeline sit close under their group. */
// The blocks that arrive (MOTION.md §3). By type, not only by index, so a timeline row never remounts when a block above it goes.
const HEAD = new Set<Row['type']>(['context', 'lead', 'picks', 'age', 'deals', 'note', 'soon', 'surprise', 'links', 'empty']);
const ABOVE: Record<Row['type'], number> = {
  context: 0,
  lead: space.md,
  picks: space.xl,
  age: space.xl,
  deals: space.xl,
  note: space.md,
  soon: space.lg,
  surprise: space.xl,
  links: space.xl,
  header: space.xxl,
  group: space.lg,
  row: space.sm,
  places: space.xxl,
  empty: 0,
};

/**
 * Discover, an edited front page. Pinned: the title names the day, the day strip picks it, one button opens the filters.
 * Below: one context line, a lead, the picks ("for you"), the group deals, Überrasch mich, then every event of the day
 * by start time as one kind of row ("by time"), and the places that always work.
 */
export function Feed() {
  const { range, now, filters, events, places, next, loading: feedLoading } = useFeed();
  const { kind } = filters;
  const planOpen = usePlanTray().length > 0;
  const me = useMe();
  const router = useRouter();
  const name = firstName(me?.name);
  const { age } = useAge();
  const { from } = useNear();
  const signals = useSignals();
  const [ageCardGone, setAgeCardGone] = useState(ageCardDismissed);
  // Not while the account is still loading: its answer may be on the way.
  const askAge = me !== undefined && age === undefined && !ageCardGone;
  // This week's Wochenend-Drop leads the page when there is one. Waited for, so the lead doesn't swap after the page is up.
  const drop = useDrop();
  const loading = feedLoading || drop === undefined;
  const region = useCity();
  const { slug, city } = region;
  const cityName = city?.name ?? 'Chemnitz';
  // Rain tonight: the places (indoor first) become the "Regenplan".
  const weather = useQuery(api.weather.tonight, { citySlug: slug, now });
  const links = useQuery(api.links.feed, { citySlug: slug, now });

  const labels = filterLabels(filters, region);
  const filtered = labels.length > 0;
  const filterKey = [range, kind, filters.category, townIn(filters, slug), ...FLAGS.filter((f) => filters.flags[f])].join();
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
  // What they do (docs/tech/RANKING.md): learned taste, followed places, and what they already saved or planned.
  const mine = useQuery(api.taste.mine, me ? {} : 'skip');
  const knowsTaste = interests !== undefined || Object.keys(mine?.taste ?? {}).length > 0;
  const less = me?.less;
  const scores = useMemo(() => {
    const viewer: Viewer = {
      age,
      interests,
      taste: mine?.taste,
      follows: new Set(mine?.follows),
      // Opened on this device before, or saved / planned on the account.
      // Not what they rated "War super" the morning after: that should come up again (docs/tech/VISITS.md).
      seen: new Set([...openedBefore, ...(mine?.seen ?? [])].filter((key) => !mine?.again.includes(key))),
      // "Weniger davon": what they turned down on a pick (`why-sheet.tsx`).
      less,
      now,
    };
    // Distance is measured here: the position never leaves the device.
    const meters = (to: Site | null) => (from && to ? metersTo(from, to) : undefined);
    const map = new Map<string, Ranked>();
    for (const e of events ?? []) {
      map.set(e._id, rank({ ...e, placeId: e.place?._id, deal: !!e.deal, crew: !!signals.events[e._id]?.length, meters: meters(e.place) }, viewer));
    }
    for (const p of places ?? []) map.set(p._id, rank({ ...p, placeId: p._id, deal: !!p.deal, crew: !!signals.places[p._id]?.length, meters: meters(p) }, viewer));
    return map;
  }, [events, places, age, interests, signals, mine, less, now, from]);
  const reasonOf = (id: string) => reasonText(scores.get(id)?.reason);

  const hasDrop = !!drop;
  const rainPlan = weather?.kind === 'bad';
  const dealsOnly = !!filters.flags.deals;
  const rows = useMemo<Row[]>(() => {
    if (loading) return [];
    const e = events ?? [];
    // Nearest first once we know where the viewer is (or lives). The Regenplan keeps its order: indoor first.
    const p = byNearest(places ?? [], rainPlan ? undefined : from);
    const dropLead: Row[] = hasDrop ? [{ type: 'lead', item: null }] : [];
    if (e.length === 0 && p.length === 0) return [...dropLead, { type: 'empty' }];

    // Best first; equal scores keep the server's order (by time).
    const score = (id: string) => scores.get(id)?.score ?? 1;
    const ranked = [...e].sort((a, b) => score(b._id) - score(a._id));
    // Never something they asked for less of ("Weniger davon").
    const top = hasDrop ? undefined : ranked.find((x) => !scores.get(x._id)?.less);
    // Not five of the same, and one card outside their taste once we know it ("Mal was anderes").
    const picks = pickRail(ranked.filter((x) => x !== top), (id) => scores.get(id), PICKS_MAX, knowsTaste);
    // With the filter on, every event has a deal: the rail would repeat the timeline.
    const deals = dealsOnly ? [] : e.filter((x) => teaserFor(x.deal, age)?.firstTier).slice(0, RAIL_MAX);

    const list: Row[] = [{ type: 'context' }, ...dropLead];
    if (e.length === 0 && kind !== 'places') {
      // Nothing on (late, or a quiet day): the places carry the page as the full list, with tomorrow and the deals on top.
      const placeDeals = dealsOnly ? [] : p.filter((x) => teaserFor(x.deal, age)?.firstTier).slice(0, RAIL_MAX);
      list.push({ type: 'note' });
      if (next?.length) list.push({ type: 'soon', items: next.slice(0, RAIL_MAX) });
      if (askAge) list.push({ type: 'age' });
      if (placeDeals.length >= RAIL_MIN) list.push({ type: 'deals', items: placeDeals });
      // An admin switched each link on: one is enough for the rail.
      const linkRow: Row[] = links?.length ? [{ type: 'links', items: links }] : [];
      list.push(
        { type: 'surprise' },
        ...linkRow,
        {
          type: 'header',
          title: t(rainPlan ? 'feed.rainPlan' : 'feed.placesTitle'),
          places: true,
        },
      );
      for (const place of p) list.push({ type: 'row', item: place });
      return list;
    }
    if (top) list.push({ type: 'lead', item: top });
    if (picks.length > 0 && picks.length + (askAge ? 1 : 0) >= RAIL_MIN) list.push({ type: 'picks', items: picks, askAge });
    // No rail to end: the age question stands on its own.
    else if (askAge) list.push({ type: 'age' });
    if (deals.length >= RAIL_MIN) list.push({ type: 'deals', items: deals });
    list.push({ type: 'surprise' });
    if (links?.length) list.push({ type: 'links', items: links });
    if (e.length > 0) {
      list.push({
        type: 'header',
        title: t(`feed.timeline.${range === 'tonight' || range === 'weekend' ? range : 'day'}`),
      });
      let group = '';
      for (const event of e) {
        const g = timeGroup(range, event.startsAt);
        if (g !== group) list.push({ type: 'group', title: (group = g) });
        list.push({ type: 'row', item: event });
      }
    }
    if (p.length > 0 && kind === 'places') {
      // Only places asked for: they are the list, as rows.
      list.push({
        type: 'header',
        title: t(rainPlan ? 'feed.rainPlan' : 'feed.placesTitle'),
        places: true,
      });
      for (const place of p) list.push({ type: 'row', item: place });
    } else if (p.length > 0) list.push({ type: 'places', items: p.slice(0, RAIL_MAX) });
    return list;
  }, [knowsTaste, loading, events, places, next, kind, range, age, askAge, hasDrop, rainPlan, dealsOnly, scores, from, links]);
  // Another day or filter is a fade-through (MOTION.md §3 "Reload"): the last page fades out with the keys it had (so
  // its rows don't remount and arrive again on their way out), the next one arrives once it is there. No skeleton when
  // the answer is fast.
  const fresh = useMemo(() => ({ rows, key: filterKey }), [rows, filterKey]);
  const { shown: page, pageStyle, skeletonStyle } = useFadeThrough(loading ? undefined : fresh, filterKey);
  const shownRows = page?.rows ?? rows;
  // Which way the day moved on the strip: its title glides in from that side.
  const [turn, setTurn] = useState({ range, dir: 0 });
  if (turn.range !== range) setTurn({ range, dir: Math.sign(RANGES.indexOf(range) - RANGES.indexOf(turn.range)) });
  // The swipe is taught on the timeline's first event row only.
  const firstEventRow = rows.flatMap((r) => (r.type === 'row' && 'startsAt' in r.item ? [r.item._id] : []))[0];
  // Anonymous counts per reason, so the weights can be tuned on what gets opened (docs/tech/CONVERSION.md).
  useEffect(() => {
    const kinds = rows.flatMap((row) =>
      row.type === 'picks' ? row.items.map((x) => x.reason?.kind ?? 'none') : row.type === 'lead' && row.item ? [scores.get(row.item._id)?.reason?.kind ?? 'none'] : [],
    );
    if (kinds.length > 0) trackPicksShown(kinds);
  }, [rows, scores]);
  const empty = shownRows.at(-1)?.type === 'empty';

  // How far the page is scrolled, on the UI thread: the lead's picture drifts with it. iOS rests at minus the status bar.
  const { scrollY, onScroll, pinAt, rewind } = useTitleScroll();
  // Another day or filter starts at its top, not where the last one was scrolled to. It lands unseen (the page has
  // faded out by then), and the day strip stays under the finger.
  const list = useRef<FlatList<Row>>(null);
  const pageKey = page?.key;
  useLayoutEffect(() => {
    rewind(list.current);
  }, [pageKey, rewind]);

  const dismissAge = () => {
    dismissAgeCard();
    setAgeCardGone(true);
  };

  // New filters, new rows: they mount fresh, so the first ones arrive again. The context line stays put.
  // The lead keeps its row when another event takes it over ("Weniger davon"): the two cross-fade in place (`Swap`).
  const keyOf = (row: Row) =>
    row.type === 'context'
      ? row.type
      : `${page?.key ?? filterKey}:${row.type}:${'item' in row && row.item && row.type !== 'lead' ? row.item._id : 'title' in row ? row.title : ''}`;

  const render = (row: Row) => {
    switch (row.type) {
      case 'context':
        return (
          <View style={{ gap: space.sm }}>
            {/* What the app is for, until the first + (`addToPlan`) or its ×. */}
            <WelcomeCard />
            {eager ? (
              <Appear>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} accessibilityLiveRegion="polite">
                  <WavingHand size={iconSize.hero} wave={eager} />
                  <ThemedText variant="subhead" tone="secondaryLabel" style={{ flex: 1 }}>
                    {t('feed.eagerPull', { city: cityName })}
                  </ThemedText>
                </View>
              </Appear>
            ) : null}
            {filtered ? (
              <Appear>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Swap id={labels.join(' · ')} style={{ flex: 1 }}>
                    <ThemedText variant="label" numberOfLines={2}>
                      {labels.join(' · ')}
                    </ThemedText>
                  </Swap>
                  <Button variant="plain" label={t('filter.reset')} onPress={reset} />
                </View>
              </Appear>
            ) : null}
          </View>
        );
      case 'lead':
        return row.item ? (
          <Swap id={row.item._id}>
            <LeadCard
              item={row.item}
              age={age}
              reason={reasonOf(row.item._id)}
              signal={signals.events[row.item._id]}
              scrollY={scrollY}
              onOpen={() => trackPickOpen(scores.get(row.item!._id)?.reason?.kind)}
              onWhy={() => openWhy({ item: row.item!, why: { reason: scores.get(row.item!._id)?.reason, crew: !!signals.events[row.item!._id]?.length } })}
            />
          </Swap>
        ) : (
          <DropTeaser />
        );
      case 'picks':
        return (
          <View style={{ gap: space.sm }}>
            {/* Without anything known about the viewer it is honest about that: "Empfohlen". */}
            <SectionHeader level="editorial" title={t(personal ? 'feed.picks.forYou' : 'feed.picks.recommended')} />
            <Rail>
              {row.items.map(({ item: pick, reason }, i) => (
                // A pick that goes ("Weniger davon") fades out and the next ones slide into its place. A row, so the card keeps the rail's height.
                <Appear key={pick._id} style={{ flexDirection: 'row' }}>
                  <StaggerIn index={i} play={tabFocused}>
                    <PickCard
                      item={pick}
                      age={age}
                      reason={reasonText(reason)}
                      signal={signals.events[pick._id]}
                      onOpen={() => trackPickOpen(reason?.kind)}
                      onWhy={() => openWhy({ item: pick, why: { reason, crew: !!signals.events[pick._id]?.length } })}
                    />
                  </StaggerIn>
                </Appear>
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
        // No events, but places are open: the same art as the empty feed, a bit smaller, since the places follow below.
        return (
          <View style={{ alignItems: 'center', paddingVertical: space.lg, paddingHorizontal: space.xl }}>
            <Illustration name={range === 'tonight' ? 'sleepy-bed' : 'bus-stop'} scale={0.8} />
            <ThemedText tone="secondaryLabel" style={{ textAlign: 'center' }}>
              {t(range === 'tonight' ? 'feed.noEventsTonight' : 'feed.noEvents')}
            </ThemedText>
          </View>
        );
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
      case 'links':
        return (
          <Appear style={{ gap: space.sm }}>
            <SectionHeader level="editorial" title={t('links.rail', { city: cityName })} />
            <Rail>
              {row.items.map((link, i) => (
                <StaggerIn key={link._id} index={i} play={tabFocused}>
                  <LinkCard
                    link={link}
                    // Our page first, with the post lit up there; a city link has no page of ours, so it opens the post.
                    onPress={
                      link.about
                        ? () => router.push({ pathname: link.about!.kind === 'event' ? '/e/[id]' : '/p/[id]', params: { id: link.about!._id, link: link._id } })
                        : undefined
                    }
                  />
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
        return row.places ? <PlacesHeader title={row.title} /> : <SectionHeader level="editorial" title={row.title} />;
      case 'group':
        return <SectionHeader title={row.title} />;
      case 'row':
        return <FeedRow item={row.item} age={age} swipeTip={row.item._id === firstEventRow} />;
      case 'places':
        return (
          <View style={{ gap: space.sm }}>
            <PlacesHeader title={t(rainPlan ? 'feed.rainPlan' : 'feed.placesTitle')} />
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
            icon={filtered ? 'kitten-lamp' : range === 'tonight' ? 'sleepy-bed' : 'bus-stop'}
            title={t('feed.emptyTitle')}
            body={filtered ? t('feed.emptyFiltered') : range === 'tonight' ? t('feed.emptyTonight', { city: cityName }) : range === 'weekend' ? t('feed.empty') : t('feed.emptyOther')}
            action={
              filtered
                ? { label: t('feed.resetFilters'), onPress: reset }
                : range === 'tonight'
                  ? {
                      label: t('feed.showWeekend'),
                      onPress: () => pickRange('weekend'),
                    }
                  : undefined
            }
          />
        );
    }
  };

  return (
    <TitledScreen
      title={heroTitle(range, now, name)}
      titleFrom={turn.dir * shift.title}
      scrollY={scrollY}
      pinAt={pinAt}
      below={<DayBar />}>
      {(inset) => (
        <>
          {/* The fade sits on a wrapper: on web an animated style on the FlatList itself never reaches the DOM (the feed stayed invisible). */}
          {/* The old page is only a picture while the next one loads. */}
          <Animated.View style={[{ flex: 1 }, pageStyle]} pointerEvents={page === fresh ? 'auto' : 'none'}>
            <Animated.FlatList
              ref={list}
              data={empty ? shownRows.slice(0, -1) : shownRows}
              keyExtractor={keyOf}
              // A card that leaves (welcome, age) leaves a gap, a title that wraps moves the page: the rows slide to their new place.
              itemLayoutAnimation={slide}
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
              // Nothing on: the message is the footer (no `StaggerIn` moving it, so `VisibleCenter` measures right), centred in what is left below the title and the Drop.
              ListFooterComponent={
                empty ? (
                  <VisibleCenter>{render({ type: 'empty' })}</VisibleCenter>
                ) : weather && shownRows[0]?.type === 'context' ? (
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
          </Animated.View>
          {/* Only while there is nothing else to show: the first load, or an answer that is slow (`useFadeThrough`). */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, skeletonStyle]}>
            <View style={{ ...pageContent, paddingTop: inset.top }}>
              <FeedSkeleton />
            </View>
          </Animated.View>
          <PlanBar />
        </>
      )}
    </TitledScreen>
  );
}
