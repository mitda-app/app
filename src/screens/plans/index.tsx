import { useConvexAuth, useQuery } from 'convex/react';
import { useFocusEffect, useIsFocused, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { isOverEvent, isTonight, leading, nextUp, planState } from '@convex/lib/plan';
import { rank } from '@convex/lib/rank';
import { CITY_TZ, EVENING_H, HOUR, NIGHT_CUT_H, wallClock } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { Block, cardSurface } from '@/components/card';
import { DetailFooter } from '@/components/detail';
import { FoldRow, ListRow, Section } from '@/components/form';
import { GuideRail } from '@/components/guide';
import { Appear, skeletonOut, slide, Spotlight, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Rail } from '@/components/rail';
import { useOffline } from '@/components/screen-state';
import { TitledScreen, useTitleScroll } from '@/components/screen-title';
import { Skeleton, SkeletonRows } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { StoryCard } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { duration, planCard, space, touchTarget, radius } from '@/constants/theme';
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
import { useSignals } from '@/screens/crew';
import { GatherStart } from '@/screens/gather/start';
import { FeedRow } from '@/screens/feed/event-card';
import { asksMe, GiveawayPlanCard, onPlans } from '@/screens/giveaway/plan-card';
import { RAIL_MAX } from '@/screens/feed/rows';
import { CrewTonight, tonightOf, useCrewTonight } from '@/screens/crew/tonight';
import { queryClock } from '@/utils/clock';
import { roundHref } from '@/utils/entry';
import { formatDay, formatShort } from '@/utils/format';
import { guestToken, rememberedEvenings, rememberedGatherings, rememberedPlans } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { keepPlans } from '@/utils/kept-night-store';
import { people } from '@/utils/people';
import { usePlanCount } from '@/utils/plan-tray';
import { holdNeeds, needOf, type Need } from '@/utils/plans-tab';

import { useKept } from '@/hooks/use-kept';
import { NextCard, VoteCard, type Fixed, type Plan } from './cards';
import { usePlanActions } from './actions';
import { Again } from './again';
import { landedOf, rememberOpen } from './fixed';
import { hasKept, KEPT_AFTER, KeptNight } from './kept';
import { EveningCard } from './evening-card';
import { TrayRows } from './tray';
import { Mine } from './mine';
import { VisitCards } from './visit-card';
import { at, dateTile, Week, weekRows } from './week';

const STARTER_SHOWN = 3;
// On the `Appear` around a card that grows while it shows (a name, the way home): the card's edge slides with what is below it.
const cardClip = { borderRadius: cardSurface.borderRadius, borderCurve: cardSurface.borderCurve, overflow: 'hidden' } as const;

const voteHref = (token: string) => ({ pathname: '/v/[token]', params: { token } }) as const;
const when = (startsAt: number, placeName: string | null) => [formatShort(startsAt), placeName].filter(Boolean).join(' · ');

/**
 * Same shape as the content (title, hero card, a group of rows), so loading → content doesn't jump. `starter`: nothing
 * on this device and no account, so the tab will be the starter: its story card and one group of rows, no headers.
 */
function PlansSkeleton({ starter }: { starter: boolean }) {
  return starter ? (
    <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
      <Skeleton aspect={1} corner={radius.xl} />
      <SkeletonRows rows={2} />
    </Animated.View>
  ) : (
    <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
      <View style={{ gap: space.sm }}>
        <View style={cardSurface}>
          <Skeleton aspect={planCard.hero} corner={0} />
          <View style={{ padding: space.lg, gap: space.xs }}>
            <Skeleton line="subhead" width="45%" row={1} />
            <Skeleton line="title" width="70%" row={1} />
          </View>
        </View>
      </View>
      <SkeletonRows title="editorial" lead="thumb" />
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
  // Another one after signing out (src/utils/forget-person.ts).
  const [device, setDevice] = useState(guestToken);
  // "in 3 Std" counts down while the tab is on screen; back on it, the clock catches up at once.
  const now = useNow(60_000, focused);
  useFocusEffect(
    useCallback(() => {
      setDevice(guestToken());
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
  // Kept: a plan made or removed changes `tokens`, and the tab must not blink back to its skeleton for that.
  const plans = useKept(useQuery(api.plans.mine, { tokens, guestToken: device }), device);
  // Upcoming only; the hour, like the other queries. Evenings whose stops are all gone have nothing to show.
  const evenings = useKept(useQuery(api.evenings.mine, { tokens: eveningTokens, guestToken: device, now: hour }), device)?.filter((e) => e.titles.length > 0);
  // Einladungen (docs/tech/INVITATIONS.md): mine and the ones I was invited to, until their evening is over.
  const gatherings = useKept(useQuery(api.gatherings.mine, { tokens: gatherTokens, guestToken: device }), device)?.filter((g) => !isOverEvent(g, now));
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
  const open = useKept(useQuery(api.rounds.around, { citySlug: slug, now: hour }), slug);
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

  const mineReady =
    !isAuthenticated ||
    (rounds !== undefined &&
      lists !== undefined &&
      codes !== undefined &&
      crewAsks !== undefined &&
      giveaways !== undefined &&
      crew !== undefined &&
      follows !== undefined &&
      (!hasCrew || (crewNow.out !== undefined && crewNow.upcoming !== undefined)));
  const ready =
    plans !== undefined &&
    evenings !== undefined &&
    gatherings !== undefined &&
    open !== undefined &&
    !isLoading &&
    mineReady;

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

  // Nothing planned or collected: the tab offers a start instead (PRODUCT: useful to one person alone). What is only
  // saved is no plan (owner, 2026-12-16: the tab stood nearly empty with one saved thing): it keeps its tile under the start.
  const nothingOn = ready && fixed.length + asking.length + waiting.length + voting.length + (evenings?.length ?? 0) + (gatherings?.length ?? 0) + (giveaways?.length ?? 0) === 0;
  const starter = nothingOn && trayCount === 0;
  // Tonight's best, each with its +: the way in (mock-up plaene-polish-2.html, B). They stay until a second thing is
  // collected, so the first + is not the end of them.
  const showPicks = nothingOn && trayCount < 2;
  const tonight = useKept(useQuery(api.feed.list, showPicks ? { citySlug: slug, range: 'tonight', now: hour } : 'skip'), showPicks && slug);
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

  // Who of the crew is out tonight, with my own switch (or "Bin daheim" late at night). It belongs to the evening: under
  // the hero when that is tonight, else at the head of the week. Only with a crew: alone it says nothing.
  const crewBlock = hasCrew && crewNow.out && crewNow.upcoming ? <CrewTonight out={crewNow.out} upcoming={[]} tonight={tonightEvent} /> : null;
  const crewWithHero = !!next && isTonight(next.startsAt, now, CITY_TZ);

  // "Demnächst": everything dated that is not the hero.
  const openRounds = open && open.viewer !== 'guest' && open.viewer !== 'noAge' ? open.rounds : [];
  const week = weekRows({ fixed, next, waiting, crew: crewNow.upcoming ?? [], gatherings: gatherings ?? [], rounds: openRounds });
  const openAsk = open?.has && (open.viewer === 'guest' || open.viewer === 'noAge') ? open.viewer : null;
  const crewInWeek = crewWithHero ? null : crewBlock;

  // The chapters in the order someone asks them: what is next, what waits on me, what is collected, what runs, what is
  // coming, then what I keep here and the small print. Each is only there when it has something to show, most as a titled
  // block, as on Konto and in "Mein Place" (owner, 2026-12-17).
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
  group('needs', wins.length + toFix.length + asking.length + askers.length + toAnswer.length > 0, () => (
    <Block title={t('plans.needs')}>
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
      </View>
    </Block>
  ));

  // What is collected for the next vote, item by item (W17), with "Wer ist mitda?" under it.
  group('tray', trayCount > 0, () => <TrayRows draft={draft} />);

  // Votes I have answered: they still run, live.
  // Under them, what happens next: the account hears when it is fixed. A guest gets that as the row's offer (the
  // sign-in sheet), so the page keeps its shape at sign-in (mock-up signup-rework-2.html, 3b).
  group('running', answered.length > 0, () => (
    <Block title={t('plans.running')}>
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
      </View>
    </Block>
  ));

  const drawn = (giveaways ?? []).filter((x) => !asksMe(x, now));
  group('giveaways', drawn.length > 0, () => (
    <Block title={t('giveaway.plans')}>
      <View style={{ gap: space.lg }}>{drawn.map(giveawayCard)}</View>
    </Block>
  ));

  group('week', week.length > 0 || !!openAsk || !!crewInWeek, () => <Week rows={week} ask={openAsk} crew={crewInWeek} all={allWeek} setAll={setAllWeek} />);

  group('evenings', !!evenings?.length, () => (
    <Block title={t('eveningPage.mine')}>
      <Rail>
        {evenings!.map((e) => (
          <EveningCard key={e.token} evening={e} />
        ))}
      </Rail>
    </Block>
  ));

  // Nothing planned yet: the poster says how a plan begins, and the rows under it are where.
  group('starter', starter, () => <StoryCard crew={['calm']} align="start" title={t('plans.emptyTitle')} body={t('plans.empty')} />);

  // After midnight the feed's word for what is left of the night. The feed's own rows, each with its +.
  group('picks', showPicks && best.length > 0, () => (
    <Block title={t(wallClock(now, CITY_TZ).h < NIGHT_CUT_H ? 'feed.range.lateNight' : 'plans.tonight')}>
      <View style={{ gap: space.sm }}>
        {best.map((e) => (
          <FeedRow key={e._id} item={e} age={age} signal={signals.events[e._id]} />
        ))}
      </View>
    </Block>
  ));

  group('mine', true, () => <Mine signedIn={isAuthenticated} lists={lists} codes={codes} crew={crew} follows={follows} now={now} />);

  group('guides', !!guides?.length, () => (
    <Appear>
      <Block title={t('guides.rail')} accessory={<Button variant="plain" label={t('guides.all')} href={'/lists' as Href} />}>
        <GuideRail guides={guides!} play={focused} />
      </Block>
    </Appear>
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
        <FoldRow key="fold" icon="history" title={t('plans.past', { count: past.length })} open={pastOpen} onPress={() => setPastOpen(!pastOpen)} />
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

  // "Deins" lived on Konto before Pläne v2.
  const spotMine = focus === 'people' && groups.some((g) => g.key === 'mine');
  useEffect(() => {
    if (!ready || !focused || !spotMine) return;
    // After the groups have laid out and started to arrive.
    const id = setTimeout(() => {
      const y = tops.current.mine;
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
  }, [ready, focused, spotMine, router, height, scroll]);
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
                  {key === 'mine' ? <Spotlight play={spot}>{node}</Spotlight> : node}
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
