import { useConvexAuth, useQuery } from 'convex/react';
import { useFocusEffect, useIsFocused, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { isOverEvent, isTonight, leading, nextUp, planState } from '@convex/lib/plan';
import { rank } from '@convex/lib/rank';
import { CLAIM_MS } from '@convex/lib/redeem';
import { CITY_TZ, EVENING_H, HOUR, NIGHT_CUT_H, wallClock } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { Block, cardSurface } from '@/components/card';
import { DetailFooter } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { GuideRail } from '@/components/guide';
import { Icon } from '@/components/icon';
import { Appear, skeletonOut, slide, Spotlight, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Rail } from '@/components/rail';
import { RollingNumber } from '@/components/rolling-number';
import { useOffline } from '@/components/screen-state';
import { TitledScreen, useTitleScroll } from '@/components/screen-title';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { StoryCard } from '@/components/story-card';
import { StubTile } from '@/components/stub-tile';
import { ThemedText } from '@/components/themed-text';
import { categoryColor, colors, control, duration, planCard, space, timelineRow, touchTarget, type } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useMyGiveaways } from '@/hooks/use-giveaway';
import { useInterests } from '@/hooks/use-interests';
import { useMe } from '@/hooks/use-me';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { useGate } from '@/hooks/use-nudge';
import { useSharePlan } from '@/hooks/use-share-plan';
import { useTabFocused, useTabUse } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { people, useSignals } from '@/screens/crew';
import { whereLine } from '@/screens/gather/page';
import { GatherStart } from '@/screens/gather/start';
import { FeedRow } from '@/screens/feed/event-card';
import { asksMe, GiveawayPlanCard, onPlans } from '@/screens/giveaway/plan-card';
import { RAIL_MAX } from '@/screens/feed/use-feed';
import { CrewTonight, tonightOf, useCrewTonight } from '@/screens/crew/tonight';
import { queryClock } from '@/utils/clock';
import { roundHref } from '@/utils/entry';
import { formatDay, formatDayOfMonth, formatShort, formatTime, nightKey } from '@/utils/format';
import { guestToken, rememberedEvenings, rememberedGatherings, rememberedPlans } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { keepPlans } from '@/utils/kept-night-store';
import { usePlanCount } from '@/utils/plan-tray';
import { holdNeeds, needOf, type Need } from '@/utils/plans-tab';

import { useKept } from '@/hooks/use-kept';
import { fixedPath, NextCard, VoteCard, type Fixed, type Plan, type PosterItem } from './cards';
import { usePlanActions } from './actions';
import { Again } from './again';
import { landedOf, rememberOpen } from './fixed';
import { hasKept, KEPT_AFTER, KeptNight } from './kept';
import { EveningCard } from './evening-card';
import { TrayRows } from './tray';
import { VisitCards } from './visit-card';
import { perkText } from '@convex/lib/perk';

// A two-line row, for the skeleton.
const ROW = control.lg + space.lg;
// The tab is not a history: the newest few codes are enough to reopen tonight's.
const CODES_SHOWN = 5;
const SAVED_SHOWN = 8;
const STARTER_SHOWN = 3;
/** The groups that lived on Konto before Pläne v2; Konto's nudge sends people here (`?focus=people`). */
const MOVED_FROM_ACCOUNT = ['mine'];
// "Demnächst" folds after this many days.
const WEEK_DAYS = 3;
// On the `Appear` around a card that grows while it shows (a name, the way home): the card's edge slides with what is below it.
const cardClip = { borderRadius: cardSurface.borderRadius, borderCurve: cardSurface.borderCurve, overflow: 'hidden' } as const;

const voteHref = (token: string) => ({ pathname: '/v/[token]', params: { token } }) as const;
const when = (startsAt: number, placeName: string | null) => [formatShort(startsAt), placeName].filter(Boolean).join(' · ');
// In the week the date tile says the day: the row says the time.
const at = (startsAt: number, placeName: string | null) => [formatTime(startsAt), placeName].filter(Boolean).join(' · ');
/** The one look of a date on the tab: the day's tile in the colour of what happens, as on a place page. */
const dateTile = (startsAt: number, categories: readonly string[]) => <StubTile caption={formatDay(startsAt)} big={formatDayOfMonth(startsAt)} color={categoryColor(categories).soft} />;
/** A row of "Demnächst": when, its categories (the date tile's colour), and the row with the tile or its room in front. */
type Dated = { key: string; startsAt: number; categories: readonly string[]; row: (leading: ReactNode) => ReactNode };

/**
 * Same shape as the content (title, hero card, a group of rows), so loading → content doesn't jump. `starter`: nothing
 * on this device and no account, so the tab will be the starter: its story card and one group of rows, no headers.
 */
function PlansSkeleton({ starter }: { starter: boolean }) {
  return starter ? (
    <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
      <View style={{ ...cardSurface, aspectRatio: 1, backgroundColor: colors.fill }} />
      <View style={{ ...cardSurface, height: ROW * 2, backgroundColor: colors.fill }} />
    </Animated.View>
  ) : (
    <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
      <View style={{ gap: space.sm }}>
        <View style={cardSurface}>
          <View style={{ aspectRatio: planCard.hero, backgroundColor: colors.fill }} />
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Skeleton width="45%" height={type.subhead.lineHeight} />
            <Skeleton width="70%" height={type.title.lineHeight} />
          </View>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <Skeleton width="30%" height={type.headline.lineHeight} />
        <View style={{ ...cardSurface, height: ROW * 2, backgroundColor: colors.fill }} />
      </View>
    </Animated.View>
  );
}

/**
 * "Pläne" tab: what you are in on, ordered by state (docs/tech/SOCIAL.md). A plan has a life: collected (the tray) →
 * voting → fixed → tonight → over, and each thing shows where it stands: the next fixed thing as the hero, what waits
 * on you ("Braucht dich": a vote of yours to fix, round requests, a vote to answer), the votes you have answered, what
 * you saved, your deal codes, then crew, followed places and what is over.
 * Groups without content are hidden. With nothing planned the tab is a starter: tonight's picks and "Überrasch mich".
 * Votes work without an account (tokens kept on the device); everything else needs one and is simply absent for guests.
 */
export function PlansScreen() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const signals = useSignals();
  const focused = useTabFocused();
  useTabUse('tabPlans');
  const trayCount = usePlanCount();
  const draft = useSharePlan();
  const gate = useGate();
  const { age } = useAge();

  // Tabs stay mounted: on focus re-read the device's plans (one may have been made in the feed) and the clock.
  const [tokens, setTokens] = useState(rememberedPlans);
  // Saved and opened "Überrasch mich" evenings (src/screens/evening), kept the same way.
  const [eveningTokens, setEveningTokens] = useState(rememberedEvenings);
  // Einladungen this device made or opened (src/screens/gather), kept the same way.
  const [gatherTokens, setGatherTokens] = useState(rememberedGatherings);
  // "in 3 Std" counts down while the tab is on screen; back on it, the clock catches up at once.
  const now = useNow(60_000, focused);
  useFocusEffect(
    useCallback(() => {
      const next = rememberedPlans();
      setTokens((prev) => (prev.join() === next.join() ? prev : next));
      const nextEvenings = rememberedEvenings();
      setEveningTokens((prev) => (prev.join() === nextEvenings.join() ? prev : nextEvenings));
      const nextGatherings = rememberedGatherings();
      setGatherTokens((prev) => (prev.join() === nextGatherings.join() ? prev : nextGatherings));
    }, []),
  );
  // Queries take the hour, not the minute: they stay cached and don't resubscribe with every tick.
  const hour = queryClock(now, HOUR);

  const account = isAuthenticated ? {} : 'skip';
  const [device] = useState(guestToken);
  // Kept: a plan made or removed changes `tokens`, and the tab must not blink back to its skeleton for that.
  const plans = useKept(useQuery(api.plans.mine, { tokens, guestToken: device }));
  // Upcoming only; the hour, like the other queries. Evenings whose stops are all gone have nothing to show.
  const evenings = useKept(useQuery(api.evenings.mine, { tokens: eveningTokens, guestToken: device, now: hour }))?.filter((e) => e.titles.length > 0);
  // Einladungen (docs/tech/INVITATIONS.md): mine and the ones I was invited to, until their evening is over.
  const gatherings = useKept(useQuery(api.gatherings.mine, { tokens: gatherTokens, guestToken: device }))?.filter((g) => !isOverEvent(g, now));
  const rounds = useKept(useQuery(api.rounds.mine, isAuthenticated ? { now: hour } : 'skip'), isAuthenticated);
  const lists = useQuery(api.lists.mine, account);
  const codes = useKept(useQuery(api.redemptions.mine, isAuthenticated ? { now: hour } : 'skip'), isAuthenticated);
  const crew = useQuery(api.crew.list, account);
  // Who asked me into their crew and waits (convex/crew.ts `asks`): a row under "Braucht dich".
  const crewAsks = useKept(useQuery(api.crew.asks, account), isAuthenticated);
  // Verlosungen I am in (convex/giveaways.ts), until they or their event are over.
  const giveaways = useKept(useMyGiveaways(isAuthenticated), isAuthenticated)?.filter((x) => onPlans(x, now));
  const { slug } = useCity();
  // Rounds in town with a seat left, for anyone (guests learn only that there are some): hidden when there is none.
  const open = useKept(useQuery(api.rounds.around, { citySlug: slug, now: hour }));
  const follows = useQuery(api.follows.mine, account);
  // The house's lists (docs/tech/GUIDES.md): ideas for the next plan. Not part of `ready`: they arrive under everything of mine.
  const guides = useKept(useQuery(api.guides.list, { citySlug: slug, now: hour }), slug)?.house.slice(0, RAIL_MAX);
  const hasCrew = !!crew?.members.length;
  const crewNow = useCrewTonight(hour, hasCrew);
  const actions = usePlanActions();
  const [pastOpen, setPastOpen] = useState(false);
  const [allWeek, setAllWeek] = useState(false);
  // `?focus=people` (Konto's "Du suchst deine Crew?"): scroll to what moved here from Konto and light it up once.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const { scrollY, onScroll } = useTitleScroll();
  const tops = useRef<Record<string, number>>({});
  const [spot, setSpot] = useState(0);
  const { height } = useWindowDimensions();

  const ready = plans !== undefined && evenings !== undefined && gatherings !== undefined && open !== undefined && !isLoading && (!isAuthenticated || (rounds !== undefined && lists !== undefined && codes !== undefined && crewAsks !== undefined && giveaways !== undefined && crew !== undefined && follows !== undefined && (!hasCrew || (crewNow.out !== undefined && crewNow.upcoming !== undefined))));

  // No connection and nothing to show for a while: what the phone kept, else the error with a retry (golden rule 12).
  const [kept] = useState(hasKept);
  const { offline, retry } = useOffline(!ready, kept ? KEPT_AFTER : undefined);
  // Kept as it changes: the last thing fixed before the cellar has to be in it. `WidgetSync` keeps it without this tab.
  const mineLoaded = !isLoading && (!isAuthenticated || rounds !== undefined);
  useEffect(() => {
    if (plans && mineLoaded) keepPlans(plans, rounds ?? []);
  }, [plans, rounds, mineLoaded]);

  // Every plan in its state, and every round by what it asks of me. The compiler keeps each filter until `plans` or the
  // minute changes; a shared array or a helper's result it takes as mutable and skips the whole tab (`landed` below).
  const byState = (state: ReturnType<typeof planState>) => (plans ?? []).filter((p) => planState(p, now) === state);
  const voting = byState('voting');
  const past = byState('over');
  const fixed: Fixed[] = [
    ...byState('fixed').flatMap((p) => {
      const w = p.options.find((o) => o._id === p.winnerId);
      return w
        ? [
            {
              // An event or a place (docs/tech/SHARING.md "Places in a plan"): `kind` and `_id` come with the option.
              ...w,
              // A whole evening (`plans.createEvening`): the hero lists its stops and opens the plan.
              stops: p.evening?.stops,
              key: p.token,
              names: w.voters,
              people: w.votes,
            },
          ]
        : [];
    }),
    // A round's own id is its key; `_id` is where the row goes: its event.
    ...(rounds ?? []).flatMap((r) => (r.my === 'pending' ? [] : [{ ...r, key: r._id, kind: 'event' as const, _id: r.eventId, deal: null, my: r.my }])),
  ].sort((a, b) => a.startsAt - b.startsAt);
  const next = nextUp(fixed, now);
  // For "Ich bin heute unterwegs": the crew then knows where.
  const tonightEvent = tonightOf(fixed, now);
  const later = fixed.filter((x) => x !== next);
  const asking = (rounds ?? []).filter((r) => r.requests > 0);
  // "Braucht dich": what each open vote asks of me (`needOf`), and with that the group it sits in. The group holds
  // while the tab is in front, so a card I just answered stays under my thumb; it is sorted again once I leave.
  const inFront = useIsFocused();
  const needs: Record<string, Need> = Object.fromEntries(voting.map((p) => [p.token, needOf(p, now)]));
  const [held, setHeld] = useState({ inFront, needs });
  const placed = holdNeeds(held.needs, needs, inFront && held.inFront);
  if (held.inFront !== inFront || JSON.stringify(placed) !== JSON.stringify(held.needs)) setHeld({ inFront, needs: placed });
  const toFix = voting.filter((p) => placed[p.token] === 'fix');
  const toAnswer = voting.filter((p) => placed[p.token] === 'answer');
  const answered = voting.filter((p) => placed[p.token] === 'none');
  const waiting = (rounds ?? []).filter((r) => r.my === 'pending');
  const savedCount = (lists ?? []).reduce((n, l) => n + l.count, 0);
  const saved: PosterItem[] = [...new Map((lists ?? []).flatMap((l) => l.preview).map((x) => [x._id, x])).values()].filter((x) => x.startsAt == null || !isOverEvent({ startsAt: x.startsAt, endsAt: x.endsAt }, now)).slice(0, SAVED_SHOWN);

  // Nothing planned or collected: the tab offers a start instead (PRODUCT: useful to one person alone). What is only
  // saved is no plan (owner, 2026-12-16: the tab stood nearly empty with one saved thing): it keeps its tile under the start.
  const nothingOn = ready && fixed.length + asking.length + waiting.length + voting.length + (evenings?.length ?? 0) + (gatherings?.length ?? 0) + (giveaways?.length ?? 0) === 0;
  const starter = nothingOn && trayCount === 0;
  // Tonight's best, each with its +: the way in (mock-up plaene-polish-2.html, B). They stay until a second thing is
  // collected, so the first + is not the end of them.
  const showPicks = nothingOn && trayCount < 2;
  const tonight = useKept(useQuery(api.feed.list, showPicks ? { citySlug: slug, range: 'tonight', now: hour } : 'skip'), showPicks);
  // The feed's own ranking (docs/tech/RANKING.md): what fits this viewer best; outside their age (score 0) never.
  const interests = useInterests().ranked;
  // "Weniger davon" counts here too: a turned-down place, series or kind is never offered as tonight's best.
  const less = useMe()?.less;
  const best = (tonight ?? [])
    .map((e) => ({ e, ...rank({ ...e, placeId: e.place?._id, deal: !!e.deal }, { age, interests, less }) }))
    .filter((x) => x.score > 0 && !x.less)
    .sort((a, b) => b.score - a.score)
    .slice(0, STARTER_SHOWN)
    .map(({ e }) => e);

  // The vote result lands: a plan seen open is fixed now. Once per plan, and only while the tab is on screen,
  // so the haptic always has its visual: the card arriving under "Als Nächstes" (with a pop when it is the hero).
  const openTokens = voting.map((p) => p.token).join();
  const fixedTokens = byState('fixed').map((p) => p.token).join();
  const landed = useMemo(() => (ready && focused && fixedTokens ? landedOf(fixedTokens.split(',')) : []), [ready, focused, fixedTokens]);
  useEffect(() => {
    if (landed.length > 0) haptic.success();
  }, [landed]);
  useEffect(() => {
    if (ready && focused) rememberOpen(openTokens ? openTokens.split(',') : []);
  }, [ready, focused, openTokens]);

  // The pinned title names the state.
  const title = !ready
    ? t('plans.title')
    : starter
      ? // The story card asks the question; the title only names the tab.
        t('plans.title')
      : next
      ? isTonight(next.startsAt, now, CITY_TZ)
        ? // An evening starts at 17:00 and runs to the night's end next morning.
          t(wallClock(next.startsAt, CITY_TZ).h >= EVENING_H || wallClock(next.startsAt, CITY_TZ).h < NIGHT_CUT_H ? 'plans.hero.tonight' : 'plans.hero.today')
        : t('plans.hero.day', { day: formatDay(next.startsAt) })
      : voting.length > 0
        ? t('plans.hero.voting')
        : trayCount > 0
          ? t('plans.hero.draft')
          : t('plans.hero.none');

  // A thing I am in on, as a row of the week: the date tile (or the room it takes) leads, the row says the time.
  const fixedRow = (x: Fixed, leading: ReactNode) => (
    <ListRow
      key={x.key}
      accessibilityRole="link"
      leading={leading}
      meta={at(x.startsAt, x.placeName)}
      title={x.title}
      badge={
        x.cancelled
          ? { label: t(x.kind === 'place' ? 'planPlace.gone' : 'event.cancelled'), tone: 'muted' }
          : x.my
            ? {
                label: t(x.my === 'host' ? 'social.rounds.yours' : 'social.rounds.inBadge'),
                tone: 'muted',
              }
            : undefined
      }
      onPress={() => router.push(fixedPath(x) as Href)}
    />
  );

  // A running vote, answerable in place, wherever it sits.
  const voteCard = (plan: Plan) => (
    <Appear key={plan.token} style={cardClip}>
      <VoteCard
        plan={plan}
        ready={needs[plan.token] === 'fix'}
        onFix={plan.mine && plan.voters > 0 ? () => actions.fix(plan) : undefined}
        // Gone from the device's list too, so the card leaves without waiting for the next focus.
        onRemove={() => actions.remove(plan, () => setTokens(rememberedPlans()))}
      />
    </Appear>
  );

  const giveawayCard = (x: NonNullable<typeof giveaways>[number]) => (
    <Appear key={x._id}>
      <GiveawayPlanCard item={x} now={now} />
    </Appear>
  );

  // A chapter of the tab: a titled block, as on Konto and in "Mein Place" (owner, 2026-12-17).
  const chapter = (title: string, body: ReactNode, accessory?: ReactNode) => (
    <Block title={title} accessory={accessory}>
      {body}
    </Block>
  );

  // Who of the crew is out tonight, with my own switch (or "Bin daheim" late at night). It belongs to the evening: under
  // the hero when that is tonight, else at the head of the week. Only with a crew: alone it says nothing.
  const crewBlock = hasCrew && crewNow.out && crewNow.upcoming ? <CrewTonight out={crewNow.out} upcoming={[]} tonight={tonightEvent} /> : null;
  const crewWithHero = !!next && isTonight(next.startsAt, now, CITY_TZ);

  // "Demnächst": everything dated that is not the hero, as one list by day (the place page's "Was läuft"): my other
  // plans and rounds, the rounds that wait for the host, the crew's plans and the rounds in town with a seat left.
  const mineIds = new Set(fixed.map((x) => x._id));
  const openRounds = open && open.viewer !== 'guest' && open.viewer !== 'noAge' ? open.rounds : [];
  const dated: Dated[] = [
    ...later.map((x) => ({ key: `f${x.key}`, startsAt: x.startsAt, categories: x.categories, row: (leading: ReactNode) => fixedRow(x, leading) })),
    ...waiting.map((r) => ({
      key: `w${r._id}`,
      startsAt: r.startsAt,
      categories: r.categories,
      row: (leading: ReactNode) => (
        <ListRow
          key={r._id}
          accessibilityRole="link"
          leading={leading}
          meta={at(r.startsAt, r.placeName)}
          title={r.title}
          badge={{ label: t(r.cancelled ? 'event.cancelled' : 'social.rounds.pending'), tone: 'muted' }}
          onPress={() => router.push(roundHref(r._id))}
        />
      ),
    })),
    // The crew's plans that are not mine already: there my own row says it.
    ...(crewNow.upcoming ?? [])
      .filter((p) => !mineIds.has(p.eventId))
      .map((p) => ({
        key: `c${p.eventId}`,
        startsAt: p.startsAt,
        // Older backends send no categories: the tile takes the brand's pink then.
        categories: p.categories ?? [],
        row: (leading: ReactNode) => (
          <ListRow
            key={p.eventId}
            accessibilityRole="link"
            leading={leading}
            meta={at(p.startsAt, p.placeName)}
            title={p.title}
            subtitle={t('social.crew.going', { who: people(p.names), count: p.names.length })}
            onPress={() => router.push(`/e/${p.eventId}` as Href)}
          />
        ),
      })),
    // Einladungen: my own with who is in, a received one with who asks; unanswered, it says so.
    ...(gatherings ?? []).map((g) => ({
      key: `g${g.token}`,
      startsAt: g.startsAt,
      categories: [g.category],
      row: (leading: ReactNode) => (
        <ListRow
          key={g.token}
          accessibilityRole="link"
          leading={leading}
          meta={at(g.startsAt, whereLine(g))}
          title={g.title}
          subtitle={g.mine ? (g.people?.yes.length ? t('gather.row.going', { who: people(g.people.yes), count: g.people.yes.length }) : t('gather.row.byYou')) : g.hostName ? t('gather.row.by', { name: g.hostName }) : undefined}
          badge={g.status === 'cancelled' ? { label: t('gather.row.cancelled'), tone: 'muted' } : !g.mine && !g.my ? { label: t('gather.row.answer'), tone: 'default' } : undefined}
          onPress={() => router.push(`/g/${g.token}` as Href)}
        />
      ),
    })),
    ...openRounds.map((r) => ({
      key: `o${r._id}`,
      startsAt: r.startsAt,
      categories: r.categories ?? [],
      row: (leading: ReactNode) => (
        <ListRow
          key={r._id}
          accessibilityRole="link"
          leading={leading}
          meta={at(r.startsAt, r.placeName)}
          title={r.title}
          subtitle={[r.people > 1 ? t('social.rounds.title', { name: r.host, count: r.people - 1 }) : r.host, t('social.rounds.spots', { count: r.spotsLeft })].join(' · ')}
          badge={r.crew ? { label: t('social.rounds.crewBadge'), tone: 'muted' } : undefined}
          onPress={() => router.push(roundHref(r._id))}
        />
      ),
    })),
  ].sort((a, b) => a.startsAt - b.startsAt);
  // One date tile per night (a club night after midnight is still that evening), in the colour of its first event.
  const days: { key: string; items: Dated[] }[] = [];
  for (const d of dated) {
    const k = nightKey(d.startsAt);
    const last = days[days.length - 1];
    if (last?.key === k) last.items.push(d);
    else days.push({ key: k, items: [d] });
  }
  // Long weeks fold after three days, with the same row that opens them again as a place page's events.
  const weekFolded = days.length > WEEK_DAYS + 1 && !allWeek;
  const shownDays = weekFolded ? days.slice(0, WEEK_DAYS) : days;
  // A guest, or nobody's age yet, only learns that there are rounds: one row that asks first.
  const openAsk =
    open?.has && open.viewer === 'guest' ? (
      <ListRow key="openAsk" icon="group" title={t('social.rounds.aroundHas')} accessory="chevron" accessibilityLabel={`${t('social.rounds.aroundHas')} ${t('social.rounds.join')}`} onPress={() => gate('round')} />
    ) : open?.has && open.viewer === 'noAge' ? (
      <ListRow key="openAsk" icon="group" title={t('social.rounds.aroundHas')} subtitle={t('social.rounds.ageHint')} accessory="chevron" accessibilityLabel={`${t('social.rounds.aroundHas')} ${t('social.rounds.join')}`} href={'/age?from=round' as Href} />
    ) : null;

  // Each code reopens its screen: a claim to activate, live while it counts down, a receipt after. A claim runs CLAIM_MS
  // from `time` (the row has no `claimedUntil`); the query takes the hour, so claims that ran out since are dropped here.
  const shownCodes = (codes ?? []).filter((r) => !r.claimed || r.time + CLAIM_MS > now).slice(0, CODES_SHOWN);
  const crewNames = (crew?.members ?? []).map((m) => m.name);
  // A count at a row's end, rolling when it changes.
  const count = (n: number) => (
    <RollingNumber value={n} tone="secondaryLabel">
      {String(n)}
    </RollingNumber>
  );
  // "Deins": what is kept here, one row each with its tile, only the ones with something in them. Each deal code is
  // its own row and reopens its screen. Signed out, Crew and Folge ich show too: their pages ask for the sign-in
  // themselves. "Überrasch mich" is the starter's button while the tab is empty, a row here after that.
  const mine = [
    savedCount > 0 ? <ListRow key="saved" icon="saved" title={t('plans.saved')} subtitle={saved[0]?.title} trailing={count(savedCount)} href={'/saved' as Href} /> : null,
    ...shownCodes.map((r) => (
      <ListRow
        key={r._id}
        icon="deal"
        title={perkText(r.perk)}
        // A claim waiting to be activated is the one thing here that runs out: its line says until when.
        subtitle={[r.placeName, r.claimed ? t('redeem.mineClaimed', { time: formatTime(r.time + CLAIM_MS) }) : formatShort(r.time)].filter(Boolean).join(' · ')}
        href={`/redeem/${r._id}` as Href}
      />
    )),
    !isAuthenticated || crew ? <ListRow key="crew" icon="crew" title={t('social.crew.strip')} subtitle={hasCrew ? people(crewNames) : t('plans.crewHint')} href={'/crew' as Href} /> : null,
    !isAuthenticated || follows ? (
      <ListRow key="following" icon="following" title={t('plans.following')} subtitle={follows?.length ? people(follows.map((p) => p.name)) : t('plans.followingHint')} trailing={follows?.length ? count(follows.length) : null} href={'/following' as Href} />
    ) : null,
    <ListRow key="surprise" icon="shuffle" title={t('feed.surprise')} subtitle={t('plans.surpriseHint')} href={'/surprise' as Href} />,
  ].filter((row) => row !== null);

  // The chapters in the order someone asks them: what is next, what waits on me, what is collected, what runs, what is
  // coming, then what I keep here and the small print. Each is only there when it has something to show.
  const groups: { key: string; node: ReactNode }[] = [];
  const group = (key: string, show: boolean, node: () => ReactNode) => show && groups.push({ key, node: node() });

  group('next', !!next, () => (
    <View style={{ gap: space.sm }}>
      {/* Keyed: when another thing becomes the next one, the cards cross-fade. */}
      <Appear key={next!.key} style={cardClip}>
        <NextCard item={next!} now={now} celebrate={landed.includes(next!.key)} />
      </Appear>
      {crewWithHero && crewBlock ? <Appear>{crewBlock}</Appear> : null}
    </View>
  ));

  // Everything that waits on me, and nothing else: my vote that is ready to fix, who wants into my rounds, who wants me in their crew, a vote I
  // have not answered. No count and no "all done": answered, the group is simply gone on the next visit.
  const askers = crewAsks ?? [];
  const wins = (giveaways ?? []).filter((x) => asksMe(x, now));
  group('needs', wins.length + toFix.length + asking.length + askers.length + toAnswer.length > 0, () =>
    chapter(
      t('plans.needs'),
      <View style={{ gap: space.sm }}>
        {/* A win runs out, a vote does not: it stands first. */}
        {wins.map(giveawayCard)}
        {toFix.map(voteCard)}
        {asking.length > 0 ? (
          <Appear>
            <Section tiles>
              {asking.map((r) => (
                <ListRow
                  key={r._id}
                  accessibilityRole="link"
                  leading={dateTile(r.startsAt, r.categories ?? [])}
                  meta={at(r.startsAt, r.placeName)}
                  title={r.title}
                  // Filled: someone is waiting for your answer.
                  badge={{
                    label: t('social.rounds.requests', { count: r.requests }),
                    tone: 'default',
                  }}
                  onPress={() => router.push(roundHref(r._id))}
                />
              ))}
            </Section>
          </Appear>
        ) : null}
        {askers.length > 0 ? (
          <Appear>
            <Section tiles>
              <ListRow
                accessibilityRole="link"
                leading={<AvatarStack names={askers.map((a) => a.name)} max={2} />}
                title={t('social.crew.askedBy', { who: people(askers.map((a) => a.name)), count: askers.length })}
                subtitle={t('social.crew.requestFromPlan')}
                onPress={() => router.push('/crew' as Href)}
              />
            </Section>
          </Appear>
        ) : null}
        {toAnswer.map(voteCard)}
      </View>,
    ),
  );

  // What is collected for the next vote, item by item (W17), with "Wer ist mitda?" under it.
  group('tray', trayCount > 0, () => <TrayRows draft={draft} />);

  // Votes I have answered: they still run, live.
  // Under them, what happens next: the account hears when it is fixed. A guest gets that as the row's offer (the
  // sign-in sheet), so the page keeps its shape at sign-in (mock-up signup-rework-2.html, 3b).
  group('running', answered.length > 0, () =>
    chapter(
      t('plans.running'),
      <View style={{ gap: space.sm }}>
        {answered.map(voteCard)}
        {isAuthenticated ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {t('plans.willTell')}
          </ThemedText>
        ) : (
          <Section tiles>
            <ListRow icon="bell" title={t('plans.tellMe')} accessory="chevron" onPress={() => gate('vote')} />
          </Section>
        )}
      </View>,
    ),
  );

  const drawn = (giveaways ?? []).filter((x) => !asksMe(x, now));
  group('giveaways', drawn.length > 0, () => chapter(t('giveaway.plans'), <View style={{ gap: space.lg }}>{drawn.map(giveawayCard)}</View>));

  group('week', dated.length > 0 || !!openAsk || (!!crewBlock && !crewWithHero), () =>
    chapter(
      t('plans.week'),
      <View style={{ gap: space.sm }}>
        {!crewWithHero && crewBlock ? <Appear>{crewBlock}</Appear> : null}
        {dated.length > 0 || openAsk ? (
          <Animated.View layout={slide}>
            <Section tiles>
              {shownDays.flatMap((d) =>
                d.items.map((x, i) =>
                  x.row(i === 0 ? dateTile(x.startsAt, d.items[0].categories) : <View style={{ width: timelineRow.thumb }} />),
                ),
              )}
              {days.length > WEEK_DAYS + 1 ? (
                <ListRow
                  key="all"
                  icon="calendar"
                  title={weekFolded ? t('plans.weekAll', { count: dated.length }) : t('plans.weekFewer')}
                  expanded={!weekFolded}
                  accessory={null}
                  trailing={
                    <View style={{ transform: [{ rotate: weekFolded ? '0deg' : '180deg' }] }}>
                      <Icon name="chevronDown" size="inline" color={colors.tertiaryLabel} />
                    </View>
                  }
                  onPress={() => setAllWeek(weekFolded)}
                />
              ) : null}
              {openAsk}
            </Section>
          </Animated.View>
        ) : null}
      </View>,
    ),
  );

  group('evenings', !!evenings?.length, () =>
    chapter(
      t('eveningPage.mine'),
      <Rail>
        {evenings!.map((e) => (
          <EveningCard key={e.token} evening={e} />
        ))}
      </Rail>,
    ),
  );

  // Nothing planned yet: the poster says how a plan begins, and the rows under it are where.
  group('starter', starter, () => <StoryCard crew={['calm']} align="start" title={t('plans.emptyTitle')} body={t('plans.empty')} />);

  // After midnight the feed's word for what is left of the night. The feed's own rows, each with its +.
  group('picks', showPicks && best.length > 0, () =>
    chapter(
      t(wallClock(now, CITY_TZ).h < NIGHT_CUT_H ? 'feed.range.lateNight' : 'plans.tonight'),
      <View style={{ gap: space.sm }}>
        {best.map((e) => (
          <FeedRow key={e._id} item={e} age={age} signal={signals.events[e._id]} />
        ))}
      </View>,
    ),
  );

  group('mine', mine.length > 0, () =>
    chapter(
      t('plans.mine'),
      <Section tiles>{mine}</Section>,
    ),
  );

  group('guides', !!guides?.length, () => (
    <Appear>{chapter(t('guides.rail'), <GuideRail guides={guides!} play={focused} />, <Button variant="plain" label={t('guides.all')} href={'/lists' as Href} />)}</Appear>
  ));

  // What is over, folded: the same fold row as "Demnächst" has, the plans above it once open.
  group('past', past.length > 0, () => (
    <Animated.View layout={slide}>
      <Section tiles>
        {pastOpen
          ? past.map((plan) => {
              const top = plan.options.find((o) => o._id === plan.winnerId) ?? leading(plan.options);
              return (
                <ListRow
                  key={plan.token}
                  accessibilityRole="link"
                  leading={top ? dateTile(top.startsAt, top.categories) : undefined}
                  icon={top ? undefined : 'history'}
                  meta={top ? when(top.startsAt, top.placeName) : undefined}
                  title={top?.title ?? t('plans.closed')}
                  badge={top ? { label: t('plans.closed'), tone: 'muted' } : undefined}
                  onPress={() => router.push(voteHref(plan.token))}
                />
              );
            })
          : null}
        <ListRow
          key="fold"
          icon="history"
          title={t('plans.past', { count: past.length })}
          expanded={pastOpen}
          accessory={null}
          trailing={
            <View style={{ transform: [{ rotate: pastOpen ? '180deg' : '0deg' }] }}>
              <Icon name="chevronDown" size="inline" color={colors.tertiaryLabel} />
            </View>
          }
          onPress={() => setPastOpen(!pastOpen)}
        />
      </Section>
    </Animated.View>
  ));

  // The small print, together at the end: the vote link from the chat (an empty tab only, and not on the web, where
  // the person is in the browser) and, for a guest with plans, what an account adds.
  const linkHere = starter && process.env.EXPO_OS !== 'web';
  const signInHint = plans !== undefined && plans.length > 0 && !isAuthenticated;
  group('footer', linkHere || signInHint, () => (
    <DetailFooter>
      {linkHere ? (
        <>
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('planTab.linkHint')}
          </ThemedText>
          <Button variant="plain" icon="link" label={t('planTab.link')} onPress={() => router.push('/plan-link' as Href)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
        </>
      ) : null}
      {signInHint ? (
        <ThemedText variant="caption" tone="secondaryLabel">
          {t(process.env.EXPO_OS === 'web' ? 'plans.signInHintWeb' : 'plans.signInHint')}
        </ThemedText>
      ) : null}
    </DetailFooter>
  ));

  const firstAfter = groups.findIndex((g) => !['next', 'needs', 'tray'].includes(g.key));
  const visitsAt = firstAfter === -1 ? groups.length : firstAfter;
  const shown = [...groups.slice(0, visitsAt), { key: 'visits', node: <VisitCards afterSuper={(visit, done) => <Again visit={visit} done={done} />} /> }, ...groups.slice(visitsAt)];

  const spotKeys = focus === 'people' ? groups.filter((g) => MOVED_FROM_ACCOUNT.includes(g.key)).map((g) => g.key) : [];
  const firstSpot = spotKeys[0];
  useEffect(() => {
    if (!ready || !focused || !firstSpot) return;
    // After the groups have laid out and started to arrive.
    const id = setTimeout(() => {
      const y = tops.current[firstSpot];
      // A quarter screen of room above, so the group sits clear of the pinned title.
      if (y !== undefined)
        scroll.current?.scrollTo({
          y: Math.max(0, y - height / 4),
          animated: true,
        });
      setSpot((n) => n + 1);
      router.setParams({ focus: undefined });
    }, duration.enter);
    return () => clearTimeout(id);
  }, [ready, focused, firstSpot, router, height, scroll]);
  // Back to 0 once the halo is gone, so a group that shows up later doesn't light up on arrival.
  useEffect(() => {
    if (!spot) return;
    const id = setTimeout(() => setSpot(0), duration.hold + duration.enter * 3);
    return () => clearTimeout(id);
  }, [spot]);

  return (
    <View style={{ flex: 1 }}>
    <TitledScreen title={title} scrollY={scrollY} titleEnd={process.env.EXPO_OS === 'android' ? undefined : touchTarget}>
      {(inset) => (
        <>
        <Animated.ScrollView
          ref={scroll}
          onScroll={onScroll}
          // Android: no overscroll stretch, which would pull the content away from the title drawn over it.
          overScrollMode="never"
          scrollEventThrottle={16}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{
            ...pageContent,
            paddingTop: inset.scrollTop,
          }}>
          {!ready ? (
            <Swap id={offline ? 'offline' : 'skeleton'}>
              {offline ? (
                <KeptNight onRetry={retry} />
              ) : (
                <PlansSkeleton starter={!isAuthenticated && tokens.length + eveningTokens.length + trayCount === 0} />
              )}
            </Swap>
          ) : (
            // Arrive: the groups come in one after the other when the tab is opened. Live updates: a group that comes or
            // goes fades, and the ones below slide to their place (`Appear`).
            // "Wie war's?" sits under what is next and what waits on me: one card on top (mock-up plaene-polish.html).
            shown.map(({ key, node }, i) => (
              <Appear key={key} onLayout={(e) => (tops.current[key] = e.nativeEvent.layout.y)}>
                <StaggerIn index={i} play={focused}>
                  {MOVED_FROM_ACCOUNT.includes(key) ? <Spotlight play={spot}>{node}</Spotlight> : node}
                </StaggerIn>
              </Appear>
            ))
          )}

        </Animated.ScrollView>
        {/* Web: inside the page, which starts under the "mitda als App" strip; over the tab it sat on the strip's ×. */}
        {process.env.EXPO_OS === 'web' ? <GatherStart shown={focused} /> : null}
        </>
      )}
    </TitledScreen>
    {/* "Selbst was starten": over the tab, so it stays while the title scrolls away. */}
    {process.env.EXPO_OS === 'web' ? null : <GatherStart shown={focused} />}
    </View>
  );
}
