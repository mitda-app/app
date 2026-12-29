import { useQuery } from 'convex/react';
import { router, useIsFocused, useNavigation, type Href } from 'expo-router';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View, type FlatList } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { holidayOn } from '@convex/lib/holidays';
import { isLate, openRank } from '@convex/lib/hours';
import { frontOf, LESS, rank, type Ranked, type Reason, type Viewer } from '@convex/lib/rank';
import { partOf } from '@convex/lib/learn';
import { CITY_TZ, feedWindow, rangeOf, wallClock } from '@convex/lib/time';
import type { FunctionReturnType } from 'convex/server';
import { CategoryThumb } from '@/screens/gather/sheet';
import { useGatherStart } from '@/screens/gather/start';
import { formatDayDate, formatTime } from '@/utils/format';
import { dayWindow, FORECAST_MS } from '@convex/lib/weather';
import { Announcement, useAnnouncement } from '@/components/announcement';
import { useLargeText } from '@/components/card-frame';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { GuideRail, type GuideCardData } from '@/components/guide';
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
import { frontRails, mix, RAIL_MIN } from '@/utils/rails';
import { useTip } from '@/utils/tips';

import { AgeCard } from './age-card';
import { CompactRow } from './compact-row';
import { everyDay, FeedRow, FeedSkeleton, inRail, labelled, LeadCard, PickCard, teaserFor, type FeedItem, type FeedPlace } from './event-card';
import { FLAGS, catchUp, dayOf, dayOptions, filterLabels, heroTitle, isEvening, pickRange, rangesAt, resetAll, setKind, timeGroup, whereIn, whereLabel } from './filters';
import { PlanBar } from './plan-bar';
import { WelcomeCard } from './welcome-card';
import { DayBar, FilterLine } from './day-bar';
import { PLACE_PAGE, RAIL_MAX, useFeed } from './use-feed';
import { openWhy } from './why-sheet';

/** The page, top to bottom. Everything is a row of one list, so the timeline (every event of the day) stays virtualized. */
type Row =
  | { type: 'context' }
  /** The announcement: a row of its own, so the list closes its gap when it is closed, as it does for the age card. */
  | { type: 'news' }
  /** `item` null: the Wochenend-Drop leads. */
  | { type: 'lead'; item: FeedItem | null }
  | { type: 'picks'; items: { item: FeedItem | FeedPlace; reason: Reason | undefined }[]; askAge: boolean }
  | { type: 'age' }
  /** "Mit Gruppen-Deal": the day's events with a deal, and the Places that have one that day without an event. */
  | { type: 'deals'; items: (FeedItem | FeedPlace)[] }
  /** "Kostenlos heute". */
  | { type: 'free'; items: FeedItem[] }
  /** "Im Kino": the cinemas' films of the day (src/screens/kino/rail.tsx; it draws nothing on a day without any). */
  | { type: 'kino' }
  /** Nothing on in this range: one line saying so, and when the next thing is. `shut`: at night, with nothing open either; `soon`: tomorrow's rail follows. */
  | { type: 'note'; shut: boolean; soon: boolean }
  /** Tomorrow's events, on a night with none. */
  | { type: 'soon'; items: FeedItem[] }
  /** "Bald": beyond the day strip (`feed.soon`). */
  | { type: 'later'; items: FeedItem[] }
  /** "Von der Redaktion": the house's curated lists (docs/tech/GUIDES.md), under the day and above "Bald". */
  | { type: 'guides'; items: GuideCardData[] }
  | { type: 'surprise' }
  // Under the evening's rows: "Nichts dabei?" leads into an invitation of one's own (docs/tech/INVITATIONS.md).
  | { type: 'gather' }
  /** "Von Leuten": people's invitations we said yes to showing (docs/tech/INVITATIONS.md "In mitda zeigen"). */
  | { type: 'open'; items: FunctionReturnType<typeof api.gatherings.open> }
  /** "Aus Chemnitz": press and posts admins put in the feed (docs/tech/LINKS.md). */
  | { type: 'links'; items: LinkCardData[] }
  /** `places`: the heading of the places, which offers "In der Nähe". */
  | { type: 'header'; title: string; places?: boolean }
  | { type: 'group'; title: string }
  | { type: 'row'; item: FeedItem | FeedPlace }
  /** The desk's list column: the rows that follow each other, as the compact rows of one card. */
  | { type: 'set'; items: (FeedItem | FeedPlace)[] }
  | { type: 'places'; items: FeedPlace[] }
  /** The end of a capped places list: all of them ("Orte" picked). */
  | { type: 'more' }
  | { type: 'empty' };

/** Our page first, with the post lit up there; a city link has no page of ours, so it opens the post. */
const pageOf = (link: LinkCardData): Href | undefined =>
  link.about ? { pathname: link.about.kind === 'event' ? '/e/[id]' : '/p/[id]', params: { id: link.about._id, link: link._id } } : undefined;
// On a night without events: the best places, not a directory; "Alle Orte" ends the list.
const PLACES_LIST = 10;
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
/** The desk: rows that follow each other become one card of compact rows. */
const fold = (rows: Row[]) =>
  rows.reduce<Row[]>((out, row) => {
    const last = out.at(-1);
    if (row.type === 'row' && last?.type === 'set') last.items.push(row.item);
    else out.push(row.type === 'row' ? { type: 'set', items: [row.item] } : row);
    return out;
  }, []);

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
  const { range, now, filters, args, key, events, places, morePlaces, next, nextUp, loading: feedLoading } = useFeed(!useIsFocused());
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
  const flat = useMemo<Row[]>(() => {
    if (loading) return [];
    const e = events ?? [];
    // What suits the viewer first (docs/tech/RANKING.md "Places"), within what works now: open first, closed last (as
    // the server ranks them). The score holds the way there (`nearness`) and the rain. A muted Place goes down.
    // Page by page, as the server ranked them: a page that loads later ("Alle Places") never reorders the ones above it.
    const at = wallClock(now, tz);
    const all = places ?? [];
    const rankOf = (x: FeedPlace) => openRank(x.hours, at, x.setting === 'outdoor');
    const fit = (x: FeedPlace) => (scores.get(x._id)?.score ?? 1) * (less?.places.includes(x._id) ? LESS : 1);
    const p = Array.from({ length: Math.ceil(all.length / PLACE_PAGE) }, (_, i) => all.slice(i * PLACE_PAGE, (i + 1) * PLACE_PAGE)).flatMap((page) =>
      [...page].sort((a, b) => rankOf(a) - rankOf(b) || fit(b) - fit(a)),
    );
    const dropLead: Row[] = hasDrop ? [{ type: 'lead', item: null }] : [];
    if (e.length === 0 && p.length === 0) return [...dropLead, { type: 'empty' }];

    // A long run is a row of the day, not a poster: it would fill the rails for months. On "Heute" a Place that is
    // open or opens later, not one about to close.
    const pickable = kind === 'places' ? [] : p.filter((x) => !today || rankOf(x) <= 1);
    const { top, picks } = frontOf<FeedItem, FeedPlace>(e.filter((x) => !everyDay(x)), pickable, (id) => scores.get(id), { lead: !hasDrop, explore: knowsTaste, placeOf: (x) => ('title' in x ? x.place?._id : x._id) });
    const hasDeal = (x: FeedItem | FeedPlace) => !!teaserFor(x.deal, age)?.firstTier;
    // With the filter on, every card has a deal: the rail would repeat the list.
    const dealEvents = dealsOnly ? [] : e.filter((x) => !everyDay(x) && hasDeal(x));
    // A bar with a deal that day and no event (the weak-night deal). Not one whose event carries the deal already,
    // and not with "Places" picked: there they are the rows.
    const withEvent = new Set<string | undefined>(dealEvents.map((x) => x.place?._id));
    const dealPlaces = dealsOnly || kind === 'places' ? [] : p.filter((x) => hasDeal(x) && !withEvent.has(x._id));
    // An exhibition only in its last two weeks ("Nur noch bis …"), as on every rail.
    const bald = (later ?? []).filter((x) => inRail(x, now));
    const laterRail: Row[] = bald.length >= RAIL_MIN ? [{ type: 'later', items: bald }] : [];
    const guideRail: Row[] = guides?.length ? [{ type: 'guides', items: guides.slice(0, RAIL_MAX) }] : [];

    // One poster at a time: the announcement waits for the welcome card to go.
    const list: Row[] = [...(showNews ? [{ type: 'news' } as const] : []), { type: 'context' }, ...dropLead];
    if (e.length === 0 && kind !== 'places') {
      // Nothing on (late, or a quiet day): the note says "these places work anyway", so the places follow it, the deals
      // first. "Bald" rises to just under the note. Then tomorrow, the age question, Überrasch mich and the links.
      const placeDeals = dealPlaces.slice(0, RAIL_MAX);
      const dealRail = placeDeals.length >= RAIL_MIN;
      // Nothing twice: a place on the deal rail is not a row again.
      const rest = dealRail ? p.filter((x) => !placeDeals.includes(x)) : p;
      // At night only what is open now, still opens, or never told us its hours: "gehen trotzdem" is not true of the
      // rest (closed until the morning, parks). Nothing open at all: tomorrow comes up instead.
      const late = today && isLate(at);
      const shut = late && !p.some((x) => rankOf(x) < 2);
      const works = shut ? [] : late ? rest.filter((x) => rankOf(x) <= 2) : rest;
      const soon = (next ?? []).filter((x) => inRail(x, now)).slice(0, RAIL_MAX);
      const soonRail: Row[] = soon.length ? [{ type: 'soon', items: soon }] : [];
      // Films still count on a night without events (their rail shows tomorrow's once tonight's are over).
      list.push({ type: 'note', shut, soon: soon.length > 0 }, ...(shut ? soonRail : []), ...(kinoFilms > 0 && !dealsOnly && !freeOnly ? [{ type: 'kino' } as const] : []), ...laterRail, ...guideRail);
      if (dealRail) list.push({ type: 'deals', items: placeDeals });
      if (works.length > 0) list.push({ type: 'header', title: placesTitle, places: true });
      for (const place of works.slice(0, PLACES_LIST)) list.push({ type: 'row', item: place });
      if (rest.length > Math.min(works.length, PLACES_LIST)) list.push({ type: 'more' });
      if (!shut) list.push(...soonRail);
      if (askAge) list.push({ type: 'age' });
      list.push({ type: 'surprise' });
      // An admin switched each link on: one is enough for the rail.
      if (links?.length) list.push({ type: 'links', items: links });
      return list;
    }
    // With the age card "Für dich" is a rail from one pick on.
    const shownPicks = picks.length > 0 && picks.length + (askAge ? 1 : 0) >= RAIL_MIN ? picks : [];
    // "Kostenlos heute": only on "Heute", only what was entered as free, and not while the filter says so already.
    const freeToday = today && !freeOnly ? e.filter((x) => x.isFree && !everyDay(x)) : [];
    // Nothing twice across the lead and the rails, and at most three rails above the day (`frontRails`).
    const rails = frontRails({
      taken: [top?._id, ...shownPicks.map((x) => x.item._id)],
      picks: shownPicks.length,
      deals: mix(dealPlaces, dealEvents),
      free: freeToday,
      crowded: !!links?.length,
      max: RAIL_MAX,
    });
    // The desk has no poster: the top pick leads the picks' rows.
    const front = desk && top ? [{ item: top, reason: scores.get(top._id)?.reason }, ...shownPicks] : shownPicks;
    if (top && !desk) list.push({ type: 'lead', item: top });
    if (front.length > 0) list.push({ type: 'picks', items: front, askAge });
    // No rail to end: the age question stands on its own.
    else if (askAge) list.push({ type: 'age' });
    if (rails.deals.length > 0) list.push({ type: 'deals', items: rails.deals });
    if (rails.free.length > 0) list.push({ type: 'free', items: rails.free });
    if (kinoFilms > 0 && !dealsOnly && !freeOnly && kind !== 'places') list.push({ type: 'kino' });
    list.push({ type: 'surprise' });
    if (links?.length) list.push({ type: 'links', items: links });
    if (e.length > 0) {
      list.push({
        type: 'header',
        title: t(`feed.timeline.${range === 'weekend' || (range === 'tonight' && evening) ? range : 'day'}`),
      });
      let group = '';
      for (const event of e) {
        const g = timeGroup(range, event.startsAt, tz);
        if (g !== group) list.push({ type: 'group', title: (group = g) });
        list.push({ type: 'row', item: event });
      }
    }
    if (openOnes?.length) list.push({ type: 'open', items: openOnes });
    // Who read the whole evening and found nothing: start something yourself.
    if (e.length > 0) list.push({ type: 'gather' });
    list.push(...guideRail, ...laterRail);
    // A place on the deal rail is not on the places' rail again.
    const rest = p.filter((x) => !rails.deals.includes(x) && !shownPicks.some((pick) => pick.item === x));
    if (p.length > 0 && kind === 'places') {
      // Only places asked for: they are the list, as rows.
      list.push({ type: 'header', title: placesTitle, places: true });
      for (const place of p) list.push({ type: 'row', item: place });
    } else if (rest.length > 0) list.push({ type: 'places', items: rest.slice(0, RAIL_MAX) });
    return list;
  }, [desk, knowsTaste, loading, events, places, next, later, kind, range, today, age, askAge, showNews, hasDrop, placesTitle, dealsOnly, freeOnly, scores, less, links, openOnes, guides, evening, now, tz, kinoFilms]);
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
  const { shown: page, pageStyle, skeletonStyle } = useFadeThrough(loading ? undefined : fresh, filterKey);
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

  /** A rail of posters under its title. When one card has a label line, every card keeps it free, so the titles align. */
  const shelf = (title: string, items: (FeedItem | FeedPlace)[], dated?: boolean) => {
    const reserve = items.some((x) => labelled(x, now));
    if (desk)
      return (
        <Appear style={{ gap: space.sm }}>
          <SectionHeader level="editorial" title={title} />
          {card(items, dated ? 'date' : undefined)}
        </Appear>
      );
    return (
      <Appear style={{ gap: space.sm }}>
        <SectionHeader level="editorial" title={title} />
        <Rail>
          {items.map((item, i) => (
            <StaggerIn key={item._id} index={i} play={tabFocused}>
              <PickCard item={item} age={age} tz={tz} day={dayStart} reserve={reserve} dated={dated} signal={signals.events[item._id] ?? signals.places[item._id]} />
            </StaggerIn>
          ))}
        </Rail>
      </Appear>
    );
  };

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
            {desk ? (
              <>
                {card(row.items.map((x) => x.item))}
                {row.askAge ? (
                  <Appear>
                    <AgeCard onDismiss={dismissAge} />
                  </Appear>
                ) : null}
              </>
            ) : (
            <Rail>
              {row.items.map(({ item: pick, reason }, i) => (
                // A pick that goes ("Weniger davon") fades out and the next ones slide into its place. A row, so the card keeps the rail's height.
                <Appear key={pick._id} style={{ flexDirection: 'row' }}>
                  <StaggerIn index={i} play={tabFocused}>
                    <PickCard item={pick} age={age} tz={tz} day={dayStart} reason={reason} reserve={row.items.some((x) => labelled(x.item, now, x.reason))} signal={signals.events[pick._id] ?? signals.places[pick._id]} onOpen={openPick} onWhy={whyPick} />
                  </StaggerIn>
                </Appear>
              ))}
              {row.askAge ? (
                <Appear style={{ width: railCard }}>
                  <AgeCard compact onDismiss={dismissAge} />
                </Appear>
              ) : null}
            </Rail>
            )}
          </View>
        );
      case 'age':
        return (
          <Appear>
            <AgeCard onDismiss={dismissAge} />
          </Appear>
        );
      case 'deals':
        return shelf(t('feed.dealsTitle'), row.items);
      case 'free':
        return shelf(t('feed.freeTitle'), row.items);
      case 'kino':
        return <KinoRail range={range} play={tabFocused} />;
      case 'later':
        return shelf(t('feed.laterTitle'), row.items, true);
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
        return (
          <Appear style={{ gap: space.sm }}>
            <SectionHeader level="editorial" title={t('feed.soonTitle', { day: dayOptions(now, tz).find((o) => o.value === 'tomorrow')!.label })} accessory={<Button variant="plain" label={t('feed.soonAll')} onPress={() => pickRange('tomorrow')} />} />
            {/* One alone would leave the rail's row half empty: it is a row of the list instead. */}
            {desk ? (
              card(row.items)
            ) : row.items.length === 1 ? (
              <FeedRow item={row.items[0]} age={age} signal={signals.events[row.items[0]._id]} />
            ) : (
              <Rail>
                {row.items.map((event, i) => (
                  <StaggerIn key={event._id} index={i} play={tabFocused}>
                    <PickCard item={event} age={age} reason={reasonOf(event._id)} reserve={row.items.some((x) => labelled(x, now, reasonOf(x._id)))} signal={signals.events[event._id]} />
                  </StaggerIn>
                ))}
              </Rail>
            )}
          </Appear>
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
            {desk ? (
              card(row.items)
            ) : row.items.length === 1 ? (
              <FeedRow item={row.items[0]} age={age} tz={tz} day={dayStart} signal={signals.places[row.items[0]._id]} onWhy={whyPlace} />
            ) : (
              <Rail>
                {row.items.map((place) => (
                  // The wrapper takes the rail's height, the card fills it (as `StaggerIn` does in the rails above).
                  <View key={place._id}>
                    <PickCard item={place} age={age} tz={tz} day={dayStart} reason={reasonOf(place._id)} reserve={row.items.some((x) => labelled(x, now, reasonOf(x._id)))} signal={signals.places[place._id]} onWhy={whyPick} />
                  </View>
                ))}
              </Rail>
            )}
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
                  <FeedSkeleton compact={desk} />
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
