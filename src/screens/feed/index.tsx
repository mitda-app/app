import { useQuery } from 'convex/react';
import { router, useIsFocused, useNavigation, type Href } from 'expo-router';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { RefreshControl, StyleSheet, View, type FlatList } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { holidayOn } from '@convex/lib/holidays';
import { rank, type Ranked, type Reason, type Viewer } from '@convex/lib/rank';
import { partOf } from '@convex/lib/learn';
import { CITY_TZ, feedWindow, rangeOf, wallClock } from '@convex/lib/time';
import { CategoryThumb } from '@/screens/gather/sheet';
import { useGatherStart } from '@/screens/gather/start';
import { formatDayDate, formatTime } from '@/utils/format';
import { dayWindow, FORECAST_MS } from '@convex/lib/weather';
import { Announcement, useAnnouncement } from '@/components/announcement';
import { useLargeText } from '@/components/card-frame';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { GuideRail } from '@/components/guide';
import { Icon } from '@/components/icon';
import { LinkCard, type LinkCardData } from '@/components/link-card';
import { Appear, slide, Swap, useFadeThrough } from '@/components/motion';
import { PlacesHeader } from '@/components/near';
import { pageContent } from '@/components/page';
import { Rail } from '@/components/rail';
import { offsetOf, useNextProgramme } from '@/screens/kino/parts';
import { KinoRail } from '@/screens/kino/rail';
import { Illustration, Message, OfflineMessage, useOffline, VisibleCenter } from '@/components/screen-state';
import { TitledScreen, useTitleScroll } from '@/components/screen-title';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { WavingHand } from '@/components/waving-hand';
import { colors, iconSize, railCard, shift, space, stagger, timelineRow } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useInterests } from '@/hooks/use-interests';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { firstName, useMe } from '@/hooks/use-me';
import { useNear } from '@/hooks/use-near';
import { openedBefore } from '@/hooks/use-seen';
import { useShake } from '@/hooks/use-shake';
import { useTabFocused, useTabUse } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { useSignals } from '@/screens/crew';
import { DeskPick, useDesk } from '@/screens/desk';
import { DropTeaser, useDrop } from '@/screens/drop';
import { hasKept, KEPT_AFTER } from '@/screens/plans/kept';
import { ageCardDismissed, dismissAgeCard } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { trackPickOpen, trackPicksShown } from '@/utils/funnel';
import { ignoredBefore, trackShown, type ShownCard } from '@/utils/learn';
import { metersTo, type Site } from '@/utils/near';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { usePlanCount } from '@/utils/plan-tray';
import { pull } from '@/utils/pull';
import { useTip } from '@/utils/tips';

import { AgeCard } from './age-card';
import { CompactRow } from './compact-row';
import { FeedRow, FeedSkeleton, labelled, LeadCard, PickCard, type FeedItem, type FeedPlace } from './event-card';
import { FLAGS, catchUp, dayOf, dayOptions, filterLabels, heroTitle, isEvening, pickRange, rangesAt, resetAll, setKind, timeGroup, useMovingClock, whereIn, whereLabel } from './filters';
import { PlanBar } from './plan-bar';
import { WelcomeCard } from './welcome-card';
import { DayBar, FilterLine } from './day-bar';
import { everyDay, feedRows, fold, type Row } from './rows';
import { useFeed } from './use-feed';
import { openWhy } from './why-sheet';

/** A card of a rail, with why it is there when the rail says so. */
type Post = { item: FeedItem | FeedPlace; reason?: Reason };
type Posters = Pick<ComponentProps<typeof PickCard>, 'dated' | 'onOpen' | 'onWhy'> & { alone?: boolean; hold?: 'leaves' | 'still'; end?: ReactNode };

/** Our page first, with the post lit up there; a city link has no page of ours, so it opens the post. */
const pageOf = (link: LinkCardData): Href | undefined =>
  link.about ? { pathname: link.about.kind === 'event' ? '/e/[id]' : '/p/[id]', params: { id: link.about._id, link: link._id } } : undefined;
const ios = process.env.EXPO_OS === 'ios';
const SKY_ICON = {
  clear: 'skyClear',
  partly: 'skyPartly',
  cloudy: 'skyCloudy',
  fog: 'skyFog',
  wind: 'skyWind',
  rain: 'skyRain',
  sleet: 'skySleet',
  snow: 'skySnow',
  hail: 'skyHail',
  thunder: 'skyThunder',
} as const;
// The list's first mount and how many screens it keeps around (FlatList's defaults are 10 rows and 21 screens).
const INITIAL_ROWS = 8;
const WINDOW = 7;
// The blocks that arrive (MOTION.md §3). By type, not only by index, so a timeline row never remounts when a block above it goes.
const HEAD = new Set<Row['type']>(['news', 'context', 'lead', 'picks', 'age', 'deals', 'free', 'kino', 'note', 'soon', 'later', 'guides', 'surprise', 'links', 'empty']);
/** Room above a row: blocks stand apart, the rows of the timeline sit close under their group. */
const ABOVE: Record<Row['type'], number> = {
  // Under the announcement only: first, it has nothing above it.
  context: space.sm,
  news: 0,
  lead: space.md,
  picks: space.xl,
  age: space.xl,
  deals: space.xl,
  free: space.xl,
  kino: space.xl,
  note: space.md,
  soon: space.lg,
  later: space.xxl,
  guides: space.xxl,
  surprise: space.xl, gather: space.xl, open: space.xl,
  links: space.xl,
  header: space.xxl,
  group: space.lg,
  row: space.md,
  set: space.sm,
  places: space.xxl,
  more: space.md,
  empty: 0,
};

/**
 * Sits in a row of cards and reports them (`trackShown`, once per card and session). The list is virtualized, so
 * mounting means "came near the screen", not "is somewhere on the page".
 * shortcut: near, not in view; a rail's later cards count as shown without being scrolled to (the fit takes the
 * position into account, the device's "ignored" count only the first three). Use the list's viewability if it matters.
 */
function Shown({ cards }: { cards: ShownCard[] }) {
  useEffect(() => trackShown(cards));
  return null;
}

/**
 * Discover, an edited front page. Pinned: the title names the day, the day strip picks it, one button opens the filters.
 * Below: one context line, a lead, at most three rails (the picks "for you", the group deals, what is free today),
 * Überrasch mich, then every event of the day by start time as one kind of row ("by time"), what is coming up beyond
 * the strip ("Bald"), and the places that always work. A rail that does not come about is simply not there.
 */
export function Feed() {
  const front = useIsFocused();
  const { range, now, filters, args, key, events, places, morePlaces, next, nextUp, loading: feedLoading } = useFeed(!front);
  const { kind } = filters;
  const planOpen = usePlanCount() > 0;
  // The desk's list column (wide web): compact rows in cards instead of the big cards, and the plan is in the rail.
  const desk = useDesk();
  const startGather = useGatherStart();
  const me = useMe();
  const name = firstName(me?.name);
  const { age } = useAge();
  const { from } = useNear();
  const signals = useSignals();
  const [ageCardGone, setAgeCardGone] = useState(ageCardDismissed);
  // Not while the account is still loading: its answer may be on the way. Not beside the welcome card either: one
  // poster at a time, so the first screen keeps room for the page; it arrives once the welcome card is gone.
  const welcome = useTip('intro');
  // An announcement (docs/tech/ANNOUNCEMENTS.md) takes the poster's place once the welcome card is gone; the age question waits for both.
  const news = useAnnouncement('guests');
  const showNews = !!news && !welcome;
  const askAge = me !== undefined && age === undefined && !ageCardGone && !welcome && !news;
  // This week's Wochenend-Drop leads the page when there is one. Waited for, so the lead doesn't swap after the page is up.
  const drop = useDrop();
  const loading = feedLoading || drop === undefined || news === undefined;
  const region = useCity();
  const { slug, city } = region;
  const cityName = city?.name ?? DEFAULT_CITY_NAME;
  // Every label is in the region's time, not the device's.
  const tz = city?.timezone ?? CITY_TZ;
  // The weather of the picked day, never tonight's on another day's page. Rain: the places (indoor first) become the "Regenplan".
  const weather = useKept(useQuery(api.weather.day, { citySlug: slug, range, now }), `${slug}:${range}`);
  // Its line is there before it arrives, wherever a forecast can reach the day, so nothing moves when it does.
  const forecastWindow = dayWindow(range, now, tz);
  const awaitsWeather = !!forecastWindow && forecastWindow[0] < now + FORECAST_MS;
  const today = range === 'tonight';
  // Where the picked day begins: a Place's deal is that day's, so its card words the deal's state only on today's page.
  const span = feedWindow(range, now, tz);
  const dayStart = span[0];
  // A public holiday is named once, here (convex/lib/holidays.ts); the places then say what they know of their hours.
  const dayNoon = dayOf(range, now, tz);
  const holiday = dayNoon === null ? null : holidayOn(wallClock(dayNoon, tz));
  const large = useLargeText();
  const links = useKept(useQuery(api.links.feed, { citySlug: slug, now }), slug);
  const openOnes = useKept(useQuery(api.gatherings.open, { citySlug: slug, from: span[0], to: span[1] }), `${slug}:${range}`);

  // The context line: where first, then what.
  const where = whereLabel(filters, region);
  const labels = [...(where ? [where] : []), ...filterLabels(filters)];
  const filtered = labels.length > 0;
  const filterKey = [range, kind, filters.groups.join('+'), filters.categories.join('+'), filters.price, JSON.stringify(whereIn(filters, slug)), ...FLAGS.filter((f) => filters.flags[f])].join();
  const tabFocused = useTabFocused();
  // The same query the rail reads (one subscription): its row only on a day with films, so no empty gap.
  const kinoFilms = useNextProgramme(offsetOf(range)).data?.films.length ?? 0;
  useTabUse('tabFeed');
  // A secret: shaking the phone here deals an evening, the same as the "Überrasch mich" row (which shakes on in there).
  useShake(() => router.push('/surprise' as Href));
  const reset = () => {
    haptic.select();
    resetAll();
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
    setPulledFor(`${filterKey}:${catchUp()}`);
  };

  // What we know about the viewer (docs/tech/RANKING.md). "Everything" as interest says nothing, like a guest.
  const interests = useInterests().ranked;
  const personal = age !== undefined || interests !== undefined;
  // What they do (docs/tech/RANKING.md): learned taste, followed places, and what they already saved or planned.
  const mine = useQuery(api.taste.mine, me ? {} : 'skip');
  const knowsTaste = interests !== undefined || Object.keys(mine?.taste ?? {}).length > 0;
  // "Bald": what is worth knowing about beyond the strip. Not with "Places" (no events) or "Mit Deal" (a deal is
  // tonight's business). `follows` only from someone who follows something, so everyone else shares one answer; asked
  // once the account is known, so it is asked once. Like the links it arrives when it is there: it sits below the day.
  const dealsOnly = !!filters.flags.deals;
  const later = useKept(
    useQuery(api.feed.soon, kind === 'places' || dealsOnly || me === undefined || (me && !mine) ? 'skip' : { ...args, now, follows: mine?.follows.length ? true : undefined }),
    key,
  );
  // The house's lists: they arrive when they are there, like the links; their rail sits below the day.
  const guides = useKept(useQuery(api.guides.list, { citySlug: slug, now }), slug)?.house;
  const less = me?.less;
  // What the daily fit learned from everyone's cards (convex/learn.ts): the same for all, null before the first fit.
  const learned = useQuery(api.learn.current, {});
  const part = partOf(wallClock(now, tz).h);
  const scores = useMemo(() => {
    const viewer: Viewer = {
      age,
      interests,
      taste: mine?.taste,
      traits: mine?.traits,
      also: new Set(mine?.also),
      like: mine?.like,
      ignored: ignoredBefore,
      weights: learned?.weights ?? undefined,
      hours: learned?.hours,
      rare: new Set(learned?.rare),
      part,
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
      // Nobody walks in late to an exhibition: its time is the day's opening, not a start.
      map.set(e._id, rank({ ...e, startsAt: everyDay(e) ? undefined : e.startsAt, placeId: e.place?._id, deal: !!e.deal, crew: !!signals.events[e._id]?.length, meters: meters(e.place) }, viewer));
    }
    for (const p of places ?? []) map.set(p._id, rank({ ...p, isPlace: true, placeId: p._id, deal: !!p.deal, crew: !!signals.places[p._id]?.length, meters: meters(p) }, viewer));
    return map;
  }, [events, places, age, interests, signals, mine, less, now, from, learned, part]);
  const cardsOf = (items: readonly (FeedItem | FeedPlace)[]): ShownCard[] =>
    items.flatMap((item, pos) => {
      const r = scores.get(item._id);
      return r ? [{ id: item._id, series: 'title' in item ? item.series : null, pos, isPlace: !('title' in item), cat: item.categories[0] ?? '', part, factors: r.factors }] : [];
    });
  const reasonOf = (id: string) => scores.get(id)?.reason;
  // One function each for every pick, so the memoised cards keep their props.
  const openPick = (reason: Reason | undefined) => trackPickOpen(reason?.kind);
  const whyPick = (item: FeedItem | FeedPlace, reason: Reason | undefined) =>
    'title' in item
      ? openWhy({ item, why: { reason, crew: !!signals.events[item._id]?.length, factors: scores.get(item._id)?.factors } })
      : openWhy({ item: { categories: item.categories, place: item }, why: { reason, crew: !!signals.places[item._id]?.length, factors: scores.get(item._id)?.factors, listed: true } });
  // A Place in a list or on the Places rail: the order is the viewer's, so it can be asked about too.
  const whyPlace = (item: FeedPlace) => whyPick(item, reasonOf(item._id));

  const weatherValue = !weather ? null : weather.sky ? t('weather.value', { temp: weather.temp, sky: t(`weather.sky.${weather.sky}`) }) : t('weather.temp', { temp: weather.temp });
  const dayLine = [weatherValue, holiday && t(`hours.holiday.${holiday}`)].filter(Boolean).join(' · ');
  const sentence = weather && !filtered && (weather.kind === 'bad' || weather.kind === 'good') ? t(`weather.${weather.kind}.${today ? 'today' : 'day'}`) : null;
  // DWD terms: credit the source wherever its data changes what people see: the line, the places' title, a card's badge.
  const credited = !!weather || !!events?.some((x) => x.weather) || !!places?.some((x) => x.weather);
  const hasDrop = !!drop;
  const rainPlan = weather?.kind === 'bad';
  const placesTitle = rainPlan ? t(today ? 'feed.rainPlan' : 'weather.rainPlanDay') : weather?.kind === 'good' ? t('weather.goodPlan') : t('feed.placesTitle');
  const evening = isEvening(now, tz);
  const freeOnly = filters.price === 'free';
  const timelineTitle = t(`feed.timeline.${range === 'weekend' || (range === 'tonight' && evening) ? range : 'day'}`);
  const flat = useMemo<Row[]>(
    () =>
      loading
        ? []
        : feedRows({ range, now, tz, kind, dealsOnly, freeOnly, events, places, next, later, guides, links, open: openOnes, films: kinoFilms, hasDrop, showNews, askAge, desk, age, knowsTaste, scores, less, placesTitle, timelineTitle, groupOf: (startsAt) => timeGroup(range, startsAt, tz) }),
    [desk, knowsTaste, loading, events, places, next, later, kind, range, age, askAge, showNews, hasDrop, placesTitle, timelineTitle, dealsOnly, freeOnly, scores, less, links, openOnes, guides, now, tz, kinoFilms],
  );
  // "Als Nächstes: Freitag, 3 Sachen": to that day on the strip; past the strip to the event itself.
  const upRange = nextUp ? rangeOf(nextUp.at, now, tz) : null;
  const upDay = upRange && dayOptions(now, tz).find((o) => o.value === upRange);
  const up = !nextUp
    ? null
    : upRange && upDay
      ? { label: t('feed.nextUp', { day: upDay.accessibilityLabel ?? upDay.label, what: t('feed.count', { count: nextUp.count }) }), onPress: () => void pickRange(upRange) }
      : { label: t('feed.nextUp', { day: formatDayDate(nextUp.at), what: nextUp.title }), onPress: () => router.push({ pathname: '/e/[id]', params: { id: nextUp._id } }) };
  const rows = useMemo(() => (desk ? fold(flat) : flat), [desk, flat]);
  // The desk takes a click on a row for its pane, so the row's own press never runs: a pick opened there counts here,
  // once per pick. Only one somebody picked (`taken`), not the list's first entry standing in.
  const picked = useContext(DeskPick);
  const countedPick = useRef<string>(undefined);
  useEffect(() => {
    if (!picked?.taken || countedPick.current === picked.id) return;
    countedPick.current = picked.id;
    const hit = rows.flatMap((row) => (row.type === 'picks' ? row.items : [])).find((x) => x.item._id === picked.id);
    if (hit) trackPickOpen(hit.reason?.kind);
  }, [picked, rows]);
  // Another day or filter is a fade-through (MOTION.md §3 "Reload"): the last page fades out with the keys it had (so
  // its rows don't remount and arrive again on their way out), the next one arrives once it is there. No skeleton when
  // the answer is fast.
  const fresh = useMemo(() => ({ rows, key: filterKey }), [rows, filterKey]);
  const { shown: page, pageStyle, skeletonStyle, loading: waiting } = useFadeThrough(loading ? undefined : fresh, filterKey);
  const shownRows = page?.rows ?? rows;
  // Which way the day moved on the strip: its title glides in from that side.
  const [turn, setTurn] = useState({ range, dir: 0 });
  const order = rangesAt(now, tz);
  if (turn.range !== range) setTurn({ range, dir: Math.sign(order.indexOf(range) - order.indexOf(turn.range)) });
  // The swipe is taught on the timeline's first event row only.
  // Derived from `rows` alone, so the compiler keeps it until they change.
  const firstEventRow = rows.find((r): r is Extract<Row, { type: 'row' }> => r.type === 'row' && 'startsAt' in r.item)?.item._id;
  // Anonymous counts per reason, so the weights can be tuned on what gets opened (docs/tech/CONVERSION.md).
  useEffect(() => {
    const kinds = rows.flatMap((row) =>
      row.type === 'picks' ? row.items.map((x) => x.reason?.kind ?? 'none') : row.type === 'lead' && row.item ? [scores.get(row.item._id)?.reason?.kind ?? 'none'] : [],
    );
    if (kinds.length > 0) trackPicksShown(kinds);
  }, [rows, scores]);
  const empty = shownRows.at(-1)?.type === 'empty';
  // No connection and nothing to show for a while: the error with a retry instead of the skeleton (golden rule 12).
  // Something kept on the phone: it says so sooner, and leads there.
  const [kept] = useState(hasKept);
  const { offline, retry } = useOffline(loading, kept ? KEPT_AFTER : undefined);

  // How far the page is scrolled, on the UI thread: the lead's picture drifts with it. iOS rests at minus the status bar.
  const { scrollY, onScroll, pinAt, rewind } = useTitleScroll();
  useMovingClock(front, () => scrollY.get());
  // Another day or filter starts at its top, not where the last one was scrolled to. It lands unseen (the page has
  // faded out by then), and the day strip stays under the finger.
  const list = useRef<FlatList<Row>>(null);
  const pageKey = page?.key;
  useLayoutEffect(() => {
    rewind(list.current);
  }, [pageKey, rewind]);
  // Android and web: tapping Entdecken again scrolls to the top, as iOS does by itself (the native special effect can't
  // find this list). The web's tab bar (WebTabs' TabTrigger) emits the same `tabPress`.
  const navigation = useNavigation();
  useEffect(() => {
    if (ios) return;
    return navigation.getParent()?.addListener('tabPress' as never, () => {
      if (navigation.isFocused()) list.current?.scrollToOffset({ offset: 0, animated: true });
    });
  }, [navigation]);

  const dismissAge = () => {
    dismissAgeCard();
    setAgeCardGone(true);
  };

  // New filters, new rows: they mount fresh, so the first ones arrive again. The context line stays put.
  // The lead keeps its row when another event takes it over ("Weniger davon"): the two cross-fade in place (`Swap`).
  const keyOf = (row: Row) =>
    row.type === 'context' || row.type === 'news'
      ? row.type
      : `${page?.key ?? filterKey}:${row.type}:${'item' in row && row.item && row.type !== 'lead' ? row.item._id : 'title' in row ? row.title : row.type === 'set' ? row.items[0]._id : ''}`;

  /** The desk: a block's entries as compact rows on one card. */
  const card = (items: (FeedItem | FeedPlace)[], when?: 'time' | 'date') => (
    <Section>
      {items.map((item) => (
        <CompactRow key={item._id} item={item} age={age} tz={tz} day={dayStart} signal={signals.events[item._id] ?? signals.places[item._id]} when={when} />
      ))}
    </Section>
  );

  /**
   * The cards of a rail (the desk: compact rows on one card). When one card has a label line, every card keeps it free,
   * so the titles align. `alone`: one entry on its own is a row of the list, a rail would stay half empty. `hold`: a
   * card arrives with its rail; `leaves`: it also fades out when it goes and the next ones slide into its place;
   * `still`: it is simply there. `end`: what follows the last card.
   */
  const posters = (items: Post[], { dated, alone, hold, end, onOpen, onWhy }: Posters = {}) => {
    if (desk) return card(items.map((x) => x.item), dated ? 'date' : undefined);
    const signalOf = (id: string) => signals.events[id] ?? signals.places[id];
    if (alone && items.length === 1) return <FeedRow item={items[0].item} age={age} tz={tz} day={dayStart} signal={signalOf(items[0].item._id)} onWhy={whyPlace} />;
    const reserve = items.some((x) => labelled(x.item, now, x.reason));
    return (
      <Rail>
        {items.map(({ item, reason }, i) => {
          const poster = <PickCard item={item} age={age} tz={tz} day={dayStart} reason={reason} reserve={reserve} dated={dated} signal={signalOf(item._id)} onOpen={onOpen} onWhy={onWhy} />;
          // The wrapper takes the rail's height, the card fills it (as `StaggerIn` does).
          if (hold === 'still') return <View key={item._id}>{poster}</View>;
          if (hold !== 'leaves')
            return (
              <StaggerIn key={item._id} index={i} play={tabFocused}>
                {poster}
              </StaggerIn>
            );
          return (
            // A row, so the card keeps the rail's height.
            <Appear key={item._id} style={{ flexDirection: 'row' }}>
              <StaggerIn index={i} play={tabFocused}>
                {poster}
              </StaggerIn>
            </Appear>
          );
        })}
        {end}
      </Rail>
    );
  };

  /** A rail under its title. */
  const shelf = (title: string, items: Post[], options?: Posters, accessory?: ReactNode) => (
    <Appear style={{ gap: space.sm }}>
      <SectionHeader level="editorial" title={title} accessory={accessory} />
      {posters(items, options)}
    </Appear>
  );
  const plain = (items: (FeedItem | FeedPlace)[]): Post[] => items.map((item) => ({ item }));
  const reasoned = (items: (FeedItem | FeedPlace)[]): Post[] => items.map((item) => ({ item, reason: reasonOf(item._id) }));

  const render = (row: Row) => {
    switch (row.type) {
      case 'news':
        // Still in the list for a moment after its ×: nothing to draw then.
        return news ? <Announcement a={news} /> : null;
      case 'context':
        return (
          <View style={{ gap: space.sm }}>
            {/* What the app is for, until the first + (`addToPlan`) or its ×. */}
            <WelcomeCard scrollY={scrollY} />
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
            {/* The day in one line: the weather's short value, always ("4°, Regen"), and a holiday's name. A sentence beside
                it only in bad or good weather, and it gives way to the filter labels below. Purpose: state (`Swap`). */}
            {awaitsWeather || holiday ? (
              <Swap id={`${dayLine}|${sentence ?? ''}`} style={{ flexDirection: 'row', alignItems: 'center', flexWrap: large ? 'wrap' : 'nowrap', gap: space.xs }}>
                {weather?.sky ? <Icon name={SKY_ICON[weather.sky]} size="inline" /> : null}
                {/* A space keeps the line while the weather is on its way. */}
                <ThemedText variant="label" accessibilityLabel={weatherValue ? t('weather.label', { value: dayLine }) : undefined}>
                  {dayLine || '\u00A0'}
                </ThemedText>
                {sentence ? (
                  <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={large ? undefined : 1} style={{ flexShrink: 1 }}>
                    {sentence}
                  </ThemedText>
                ) : null}
              </Swap>
            ) : null}
            {filtered ? <FilterLine labels={labels} onReset={reset} /> : null}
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
              onOpen={openPick}
              onWhy={whyPick}
            />
            <Shown cards={cardsOf([row.item])} />
          </Swap>
        ) : (
          <DropTeaser />
        );
      case 'picks':
        return (
          <View style={{ gap: space.sm }}>
            {/* Without anything known about the viewer it is honest about that: "Empfohlen". */}
            <Shown cards={cardsOf(row.items.map((x) => x.item))} />
            <SectionHeader level="editorial" title={t(personal ? 'feed.picks.forYou' : 'feed.picks.recommended')} />
            {posters(row.items, {
              hold: 'leaves',
              onOpen: openPick,
              onWhy: whyPick,
              end: row.askAge ? (
                <Appear style={{ width: railCard }}>
                  <AgeCard compact onDismiss={dismissAge} />
                </Appear>
              ) : null,
            })}
            {desk && row.askAge ? (
              <Appear>
                <AgeCard onDismiss={dismissAge} />
              </Appear>
            ) : null}
          </View>
        );
      case 'age':
        return (
          <Appear>
            <AgeCard onDismiss={dismissAge} />
          </Appear>
        );
      case 'deals':
        return shelf(t('feed.dealsTitle'), plain(row.items));
      case 'free':
        return shelf(t('feed.freeTitle'), plain(row.items));
      case 'kino':
        return <KinoRail range={range} play={tabFocused} />;
      case 'later':
        return shelf(t('feed.laterTitle'), plain(row.items), { dated: true });
      case 'guides':
        return (
          <Appear style={{ gap: space.sm }}>
            <SectionHeader level="editorial" title={t('guides.rail')} accessory={<Button variant="plain" label={t('guides.all')} href={'/lists' as Href} />} />
            <GuideRail guides={row.items} play={tabFocused} />
          </Appear>
        );
      case 'note':
        // No events, but places are open: the same art as the empty feed, a bit smaller, since the places follow below.
        return (
          <View style={{ alignItems: 'center', paddingVertical: space.lg, paddingHorizontal: space.xl }}>
            <Illustration name={range === 'tonight' ? 'sleepy-bed' : 'bus-stop'} scale={0.8} />
            <ThemedText tone="secondaryLabel" style={{ textAlign: 'center' }}>
              {t(row.shut ? 'feed.allShut' : range === 'tonight' ? 'feed.noEventsTonight' : 'feed.noEvents')}
            </ThemedText>
            {/* One next step: the day that has something (not above tomorrow's rail, which shows it). */}
            {up && !row.soon ? (
              <Appear>
                <Button variant="plain" label={up.label} onPress={up.onPress} />
              </Appear>
            ) : null}
          </View>
        );
      case 'soon':
        return shelf(
          t('feed.soonTitle', { day: dayOptions(now, tz).find((o) => o.value === 'tomorrow')!.label }),
          reasoned(row.items),
          { alone: true },
          <Button variant="plain" label={t('feed.soonAll')} onPress={() => pickRange('tomorrow')} />,
        );
      case 'links':
        return (
          <Appear style={{ gap: space.sm }}>
            <SectionHeader level="editorial" title={t('links.rail', { city: cityName })} />
            {row.items.length === 1 ? (
              <LinkCard link={row.items[0]} href={pageOf(row.items[0])} wide />
            ) : (
              <Rail>
                {row.items.map((link, i) => (
                  <StaggerIn key={link._id} index={i} play={tabFocused}>
                    <LinkCard link={link} href={pageOf(link)} />
                  </StaggerIn>
                ))}
              </Rail>
            )}
          </Appear>
        );
      case 'surprise':
        return (
          // The action is the title, behind the tile of its kind.
          <Section tiles>
            <ListRow
              icon="shuffle"
              title={t('feed.surprise')}
              subtitle={t('feed.surpriseAsk')}
              href={'/surprise' as Href}
            />
          </Section>
        );
      case 'open':
        return (
          <Section title={t('gather.fromPeople.title')}>
            {row.items.map((g) => (
              <ListRow
                key={g.token}
                leading={<CategoryThumb category={g.category} size={timelineRow.thumb} />}
                title={g.title}
                titleLines={1}
                // A home is never named here: only whose it is.
                subtitle={[formatTime(g.startsAt), g.place ?? (g.hostName ? t('gather.fromPeople.at', { name: g.hostName }) : t('gather.fromPeople.atSomeone'))].join(' · ')}
                badge={g.adultsOnly ? { label: t('gather.ask.adultsOnly'), tone: 'default' } : undefined}
                href={`/g/${g.token}` as Href}
              />
            ))}
          </Section>
        );
      case 'gather':
        return (
          // The same row as "Überrasch mich".
          <Section tiles>
            <ListRow
              icon="group"
              title={t('gather.nothing')}
              subtitle={t('gather.nothingBody')}
              onPress={() => startGather()}
            />
          </Section>
        );
      case 'more':
        return (
          <Section tiles>
            <ListRow
              icon="place"
              title={t('feed.placesAll')}
              onPress={() => {
                haptic.select();
                setKind('places');
              }}
            />
          </Section>
        );
      case 'header':
        return row.places ? <PlacesHeader title={row.title} /> : <SectionHeader level="editorial" title={row.title} />;
      case 'group':
        return <SectionHeader title={row.title} />;
      case 'row':
        return <FeedRow item={row.item} age={age} tz={tz} day={dayStart} swipeTip={row.item._id === firstEventRow} signal={signals.events[row.item._id] ?? signals.places[row.item._id]} onWhy={whyPlace} />;
      case 'set':
        return card(row.items, 'time');
      case 'places':
        return (
          <View style={{ gap: space.sm }}>
            <Shown cards={cardsOf(row.items)} />
            <PlacesHeader title={placesTitle} />
            {posters(reasoned(row.items), { alone: true, hold: 'still', onWhy: whyPick })}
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
                : (up ?? (range === 'tonight' ? { label: t('feed.toWeekend'), onPress: () => pickRange('weekend') } : undefined))
            }
          />
        );
    }
  };

  const renderItem = ({ item, index }: { item: Row; index: number }) => (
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
  );

  return (
    <TitledScreen
      title={heroTitle(range, now, name, tz)}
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
              renderItem={renderItem}
              // The head blocks and the first timeline rows fill the first screen; the rest mounts as it nears.
              initialNumToRender={INITIAL_ROWS}
              windowSize={WINDOW}
              // Nothing on: the message is the footer (no `StaggerIn` moving it, so `VisibleCenter` measures right), centred in what is left below the title and the Drop.
              ListFooterComponent={
                empty ? (
                  <VisibleCenter>{render({ type: 'empty' })}</VisibleCenter>
                ) : credited && shownRows.some((r) => r.type === 'context') ? (
                  <ThemedText variant="caption" tone="tertiaryLabel" style={{ paddingTop: space.xl }}>
                    {t('feed.weatherSource')}
                  </ThemedText>
                ) : undefined
              }
              // "Alle Places": the next page of places as the list nears its end.
              onEndReached={kind === 'places' ? morePlaces : undefined}
              onEndReachedThreshold={1}
              onScroll={onScroll}
              // Android: no overscroll stretch, which would pull the content away from the title drawn over it.
              overScrollMode="never"
              scrollEventThrottle={16}
              // Android drops rows that are off screen; a card that leaves (welcome) slides the rows up into a hole that
              // way, and they pop in only after the slide.
              removeClippedSubviews={false}
              // iOS clamps a programmatic scroll at contentInset, not the automatic status-bar inset: without this,
              // `rewind`'s top (minus the status bar) lands a status bar lower, which is the whole title: the page came back pinned.
              scrollToOverflowEnabled
              // The spinner starts below the pinned title, not under it.
              refreshControl={
                <RefreshControl
                  refreshing={loading && pulledFor === `${filterKey}:${now}`}
                  onRefresh={refresh}
                  progressViewOffset={inset.scrollTop}
                  // Android: M3's indicator colours (Material You), not the default green on white.
                  colors={[colors.secondaryLabel]}
                  progressBackgroundColor={colors.surfaceRaised}
                />
              }
              contentInsetAdjustmentBehavior="automatic"
              contentContainerStyle={{
                ...pageContent,
                gap: 0,
                paddingTop: inset.scrollTop,
                // Room for the plan bar so the last row can scroll above it.
                // The desk has neither a tab bar nor a plan bar: the plan is a card in the rail.
                paddingBottom: desk ? space.xxxl : pageContent.paddingBottom + (planOpen ? space.xxxl : 0),
              }}
            />
          </Animated.View>
          {/* Only while there is nothing else to show: the first load, or an answer that is slow (`useFadeThrough`). Offline
              for too long, the error with its retry takes its place. */}
          <Animated.View pointerEvents={offline ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, skeletonStyle]}>
            <View style={{ ...pageContent, paddingTop: inset.top }}>
              {/* Offline: centred in the room under the pinned bar, not hanging in the top third. `VisibleCenter` outside
                  the `Swap`, which moves while it measures. */}
              {offline ? (
                <VisibleCenter>
                  <Swap id="offline">
                    <OfflineMessage onRetry={retry} onKept={kept ? () => router.navigate('/plans' as Href) : undefined} />
                  </Swap>
                </VisibleCenter>
              ) : (
                <Swap id="skeleton">
                  {waiting ? <FeedSkeleton compact={desk} /> : null}
                </Swap>
              )}
            </View>
          </Animated.View>
          {desk ? null : <PlanBar />}
        </>
      )}
    </TitledScreen>
  );
}
