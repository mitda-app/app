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
import { cardSurface, SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Appear, skeletonOut, Spotlight, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Rail } from '@/components/rail';
import { OfflineMessage, useOffline, VisibleCenter } from '@/components/screen-state';
import { TitledScreen, useTitleScroll } from '@/components/screen-title';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { StoryCard } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { colors, control, duration, planCard, space, type, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useMe } from '@/hooks/use-me';
import { useNow } from '@/hooks/use-now';
import { useGate } from '@/hooks/use-nudge';
import { useSharePlan } from '@/hooks/use-share-plan';
import { useTabFocused, useTabUse } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { FeedRow } from '@/screens/feed/event-card';
import { CrewTonight, tonightOf, useCrewTonight } from '@/screens/crew/tonight';
import { queryClock } from '@/utils/clock';
import { roundHref } from '@/utils/entry';
import { formatDay, formatShort, formatTime } from '@/utils/format';
import { guestToken, rememberedEvenings, rememberedPlans } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { usePlanCount } from '@/utils/plan-tray';
import { holdNeeds, needOf, type Need } from '@/utils/plans-tab';

import { useKept } from '@/hooks/use-kept';
import { fixedPath, NextCard, RailPoster, VoteCard, type Fixed, type Plan, type PosterItem } from './cards';
import { usePlanActions } from './actions';
import { Again } from './again';
import { landedOf, rememberOpen } from './fixed';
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
const MOVED_FROM_ACCOUNT = ['saved', 'codes', 'crew', 'people'];
// Crew plans on Pläne; /crew has them all.
const CREW_PLANS_SHOWN = 3;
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
      <View style={{ ...cardSurface, aspectRatio: 1, backgroundColor: colors.fill }} />
      <View style={{ ...cardSurface, height: ROW * 2, backgroundColor: colors.fill }} />
    </Animated.View>
  ) : (
    <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
      <View style={{ gap: space.sm }}>
        <Skeleton width="40%" height={type.headline.lineHeight} />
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
  const poster = usePoster();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const focused = useTabFocused();
  useTabUse('tabPlans');
  const trayCount = usePlanCount();
  const draft = useSharePlan();
  const me = useMe();
  const gate = useGate();
  const { age } = useAge();

  // Tabs stay mounted: on focus re-read the device's plans (one may have been made in the feed) and the clock.
  const [tokens, setTokens] = useState(rememberedPlans);
  // Saved and opened "Überrasch mich" evenings (src/screens/evening), kept the same way.
  const [eveningTokens, setEveningTokens] = useState(rememberedEvenings);
  // "in 3 Std" counts down while the tab is on screen; back on it, the clock catches up at once.
  const now = useNow(60_000, focused);
  useFocusEffect(
    useCallback(() => {
      const next = rememberedPlans();
      setTokens((prev) => (prev.join() === next.join() ? prev : next));
      const nextEvenings = rememberedEvenings();
      setEveningTokens((prev) => (prev.join() === nextEvenings.join() ? prev : nextEvenings));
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
  const rounds = useKept(useQuery(api.rounds.mine, isAuthenticated ? { now: hour } : 'skip'), isAuthenticated);
  const lists = useQuery(api.lists.mine, account);
  const codes = useKept(useQuery(api.redemptions.mine, isAuthenticated ? { now: hour } : 'skip'), isAuthenticated);
  const crew = useQuery(api.crew.list, account);
  const { slug } = useCity();
  // Rounds in town with a seat left, for anyone (guests learn only that there are some): hidden when there is none.
  const open = useKept(useQuery(api.rounds.around, { citySlug: slug, now: hour }));
  const follows = useQuery(api.follows.mine, account);
  const hasCrew = !!crew?.members.length;
  const crewNow = useCrewTonight(hour, hasCrew);
  const actions = usePlanActions();
  const [pastOpen, setPastOpen] = useState(false);
  // `?focus=people` (Konto's "Du suchst deine Crew?"): scroll to what moved here from Konto and light it up once.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const { scrollY, onScroll } = useTitleScroll();
  const tops = useRef<Record<string, number>>({});
  const [spot, setSpot] = useState(0);
  const { height } = useWindowDimensions();

  const ready = plans !== undefined && evenings !== undefined && open !== undefined && !isLoading && (!isAuthenticated || (rounds !== undefined && lists !== undefined && codes !== undefined && crew !== undefined && follows !== undefined && (!hasCrew || (crewNow.out !== undefined && crewNow.upcoming !== undefined))));

  // No connection and nothing to show for a while: the error with a retry instead of the skeleton (golden rule 12).
  const { offline, retry } = useOffline(!ready);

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

  // Nothing planned, collected or saved: the tab offers a start instead (PRODUCT: useful to one person alone).
  const starter = ready && fixed.length + asking.length + waiting.length + voting.length + trayCount + savedCount + (evenings?.length ?? 0) === 0;
  const tonight = useKept(useQuery(api.feed.list, starter ? { citySlug: slug, range: 'tonight', now: hour } : 'skip'), starter);
  // The feed's own ranking (docs/tech/RANKING.md): what fits this viewer best; outside their age (score 0) never.
  const interests = me && !me.allInterests && me.interests?.length ? me.interests : undefined;
  const best = (tonight ?? [])
    .map((e) => ({
      e,
      score: rank({ ...e, deal: !!e.deal }, { age, interests }).score,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, STARTER_SHOWN)
    .map(({ e }) => e);
  const picks: PosterItem[] = best.map((e) => ({
    ...e,
    kind: 'event',
    placeName: e.place?.name ?? null,
  }));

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

  const fixedRow = (x: Fixed) => (
    <ListRow
      key={x.key}
      accessibilityRole="link"
      meta={when(x.startsAt, x.placeName)}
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

  // The groups in the order of a plan's life. Each is only there when it has something to show.
  const groups: { key: string; node: ReactNode }[] = [];
  const group = (key: string, show: boolean, node: () => ReactNode) => show && groups.push({ key, node: node() });

  group('next', fixed.length > 0, () => (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={t('plans.next')} />
      {next ? (
        // Keyed: when another thing becomes the next one, the cards cross-fade.
        <Appear key={next.key} style={cardClip}>
          <NextCard item={next} now={now} celebrate={landed.includes(next.key)} />
        </Appear>
      ) : null}
      {later.length > 0 ? (
        <Appear>
          <Section>{later.map(fixedRow)}</Section>
        </Appear>
      ) : null}
    </View>
  ));

  group('evenings', !!evenings?.length, () => (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={t('eveningPage.mine')} />
      <Rail>
        {evenings!.map((e) => (
          <EveningCard key={e.token} evening={e} />
        ))}
      </Rail>
    </View>
  ));

  // Who of the crew is out tonight and what they have planned, with my own switch. Only with a crew: alone it says nothing.
  group('crew', hasCrew && !!crewNow.out && !!crewNow.upcoming, () => (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={t('plans.crew')} accessory={<Button variant="plain" label={t('plans.crewAll')} accessibilityLabel={t('social.crew.title')} onPress={() => router.push('/crew' as Href)} />} />
      <CrewTonight out={crewNow.out!} upcoming={crewNow.upcoming!} tonight={tonightEvent} max={CREW_PLANS_SHOWN} />
    </View>
  ));

  // Everything that waits on me, and nothing else: my vote that is ready to fix, who wants into my rounds, a vote I
  // have not answered. No count and no "all done": answered, the group is simply gone on the next visit.
  group('needs', toFix.length + asking.length + toAnswer.length > 0, () => (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={t('plans.needs')} />
      {toFix.map(voteCard)}
      {asking.length > 0 ? (
        <Appear>
          <Section>
            {asking.map((r) => (
              <ListRow
                key={r._id}
                accessibilityRole="link"
                meta={when(r.startsAt, r.placeName)}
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
      {toAnswer.map(voteCard)}
    </View>
  ));

  // What is collected for the next vote, item by item (W17), with "Wer ist mitda?" under it.
  group('tray', trayCount > 0, () => <TrayRows draft={draft} hour={hour} />);

  group('running', answered.length + waiting.length > 0, () => (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={t('plans.running')} />
      {answered.map(voteCard)}
      {waiting.length > 0 ? (
        <Appear>
          <Section>
            {waiting.map((r) => (
              <ListRow
                key={r._id}
                accessibilityRole="link"
                meta={when(r.startsAt, r.placeName)}
                title={r.title}
                badge={{
                  label: t(r.cancelled ? 'event.cancelled' : 'social.rounds.pending'),
                  tone: 'muted',
                }}
                onPress={() => router.push(roundHref(r._id))}
              />
            ))}
          </Section>
        </Appear>
      ) : null}
    </View>
  ));

  // Rounds that still take people: useful to someone with nothing planned and nobody to go with (PRODUCT §7.2).
  group('open', !!open?.has, () => (
    <Section title={t('social.rounds.heading')}>
      {open!.viewer === 'guest' ? (
        <ListRow icon="group" title={t('social.rounds.aroundHas')} accessory="chevron" accessibilityLabel={`${t('social.rounds.aroundHas')} ${t('social.rounds.join')}`} onPress={() => gate('round')} />
      ) : open!.viewer === 'noAge' ? (
        <ListRow icon="group" title={t('social.rounds.aroundHas')} subtitle={t('social.rounds.ageHint')} accessory="chevron" accessibilityLabel={`${t('social.rounds.aroundHas')} ${t('social.rounds.join')}`} href={'/age?from=round' as Href} />
      ) : (
        open!.rounds.map((r) => (
          // Live: a round that fills up or closes fades, the ones below slide.
          <Appear key={r._id}>
            <ListRow
              accessibilityRole="link"
              leading={<AvatarStack names={[r.host]} />}
              meta={when(r.startsAt, r.placeName)}
              title={r.title}
              subtitle={[r.people > 1 ? t('social.rounds.title', { name: r.host, count: r.people - 1 }) : r.host, t('social.rounds.spots', { count: r.spotsLeft })].join(' · ')}
              badge={r.crew ? { label: t('social.rounds.crewBadge'), tone: 'muted' } : undefined}
              onPress={() => router.push(roundHref(r._id))}
            />
          </Appear>
        ))
      )}
    </Section>
  ));

  group('saved', savedCount > 0, () => (
    <View style={{ gap: space.sm }}>
      {saved.length > 0 ? (
        <>
          <SectionHeader title={t('plans.saved')} accessory={<Button variant="plain" label={t('plans.savedAll')} accessibilityLabel={t('social.lists.mine')} onPress={() => router.push('/saved' as Href)} />} />
          <Rail>
            {saved.map((item) => (
              <RailPoster key={item._id} item={item} />
            ))}
          </Rail>
        </>
      ) : (
        // Saved things, but none to picture (all over or taken down): still one tap to the lists.
        <Section title={t('plans.saved')}>
          <ListRow icon="saved" title={t('plans.savedCount', { count: savedCount })} href={'/saved' as Href} />
        </Section>
      )}
    </View>
  ));

  group('starter', starter, () => (
    <View style={{ gap: space.lg }}>
      {/* Nothing planned yet: the crew asks, with the two ways in. */}
      <StoryCard crew={['mushroom']} align="start" title={t('plans.emptyTitle')} body={t('plans.empty')}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: space.md,
          }}>
          <Button icon="shuffle" label={t('feed.surprise')} onPress={() => router.push('/surprise' as Href)} />
          {/* Plain has no capsule, so no capsule padding: the pair then fits one row on a phone (402 pt: ~315 of ~321). */}
          <Button variant="plain" color={poster.fg} style={{ paddingHorizontal: 0 }} label={t('common.toFeed')} onPress={() => router.navigate('/')} />
        </View>
      </StoryCard>
      {picks.length > 0 ? (
        <Appear style={{ gap: space.sm }}>
          {/* After midnight the feed's word for what is left of the night. */}
          <SectionHeader title={t(wallClock(now, CITY_TZ).h < NIGHT_CUT_H ? 'feed.range.lateNight' : 'plans.tonight')} />
          {/* One pick alone: the feed's row, not a rail with nothing beside it. */}
          {best.length === 1 ? (
            <FeedRow item={best[0]} age={age} />
          ) : (
            <Rail>
              {picks.map((item) => (
                <RailPoster key={item._id} item={item} />
              ))}
            </Rail>
          )}
        </Appear>
      ) : null}
      {/* Voted in the browser, then got the app: the link from the chat brings that vote here (CONVERSION.md "Link einfügen"). Last, so it is in nobody's way; not on the web, where the person is in the browser. */}
      {process.env.EXPO_OS === 'web' ? null : (
        <Section>
          <ListRow accessibilityRole="button" icon="link" title={t('planTab.link')} subtitle={t('planTab.linkHint')} onPress={() => router.push('/plan-link' as Href)} />
        </Section>
      )}
    </View>
  ));

  // Each row reopens its screen: a claim to activate, live while it counts down, a receipt after. A claim runs CLAIM_MS
  // from `time` (the row has no `claimedUntil`); the query takes the hour, so claims that ran out since are dropped here.
  const shownCodes = codes?.filter((r) => !r.claimed || r.time + CLAIM_MS > now);
  group('codes', !!shownCodes?.length, () => (
    <Section title={t('redeem.mine')}>
      {shownCodes!.slice(0, CODES_SHOWN).map((r) => (
        <ListRow
          key={r._id}
          icon="deal"
          accessibilityRole="link"
          title={perkText(r.perk)}
          subtitle={[r.placeName, r.claimed ? t('redeem.mineClaimed', { time: formatTime(r.time + CLAIM_MS) }) : formatShort(r.time)].filter(Boolean).join(' · ')}
          onPress={() => router.push(`/redeem/${r._id}` as Href)}
        />
      ))}
    </Section>
  ));

  // Quiet doors at the bottom. Signed out they show too: the page opens and asks for the sign-in itself.
  group('people', !isAuthenticated || (!!crew && !!follows), () => (
    <Section>
      {/* With a crew its group above has the way in ("Alle"). */}
      {hasCrew ? null : (
        <ListRow
          accessibilityRole="link"
          icon="crew"
          title={t('social.crew.strip')}
          subtitle={t('plans.crewHint')}
          onPress={() => router.push('/crew' as Href)}
        />
      )}
      <ListRow
        accessibilityRole="link"
        icon="following"
        title={t('plans.following')}
        subtitle={follows?.length ? people(follows.map((p) => p.name)) : t('plans.followingHint')}
        onPress={() => router.push('/following' as Href)}
      />
    </Section>
  ));

  group('past', past.length > 0, () => (
    <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
      <Button
        variant="plain"
        tone="secondaryLabel"
        icon={pastOpen ? 'chevronDown' : 'history'}
        label={t('plans.past', { count: past.length })}
        accessibilityState={{ expanded: pastOpen }}
        onPress={() => setPastOpen(!pastOpen)}
      />
      {pastOpen ? (
        <Appear style={{ alignSelf: 'stretch' }}>
          <Section>
            {past.map((plan) => {
              const top = plan.options.find((o) => o._id === plan.winnerId) ?? leading(plan.options);
              return (
                <ListRow
                  key={plan.token}
                  accessibilityRole="link"
                  meta={top ? when(top.startsAt, top.placeName) : undefined}
                  title={top?.title ?? t('plans.closed')}
                  badge={top ? { label: t('plans.closed'), tone: 'muted' } : undefined}
                  onPress={() => router.push(voteHref(plan.token))}
                />
              );
            })}
          </Section>
        </Appear>
      ) : null}
    </View>
  ));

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
    <TitledScreen title={title} scrollY={scrollY}>
      {(inset) => (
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
          <VisitCards afterSuper={(visit, done) => <Again visit={visit} done={done} />} />
          {!ready ? (
            <Swap id={offline ? 'offline' : 'skeleton'}>
              {offline ? (
                <VisibleCenter>
                  <OfflineMessage onRetry={retry} />
                </VisibleCenter>
              ) : (
                <PlansSkeleton starter={!isAuthenticated && tokens.length + eveningTokens.length + trayCount === 0} />
              )}
            </Swap>
          ) : (
            // Arrive: the groups come in one after the other when the tab is opened. Live updates: a group that comes or
            // goes fades, and the ones below slide to their place (`Appear`).
            groups.map(({ key, node }, i) => (
              <Appear key={key} onLayout={(e) => (tops.current[key] = e.nativeEvent.layout.y)}>
                <StaggerIn index={i} play={focused}>
                  {MOVED_FROM_ACCOUNT.includes(key) ? <Spotlight play={spot}>{node}</Spotlight> : node}
                </StaggerIn>
              </Appear>
            ))
          )}

          {ready && plans.length > 0 && !isAuthenticated ? (
            // Comes with the first plan and goes with the last: it fades, and slides with the groups above it.
            <Appear>
              <ThemedText variant="caption" tone="secondaryLabel">
                {t(process.env.EXPO_OS === 'web' ? 'plans.signInHintWeb' : 'plans.signInHint')}
              </ThemedText>
            </Appear>
          ) : null}
        </Animated.ScrollView>
      )}
    </TitledScreen>
  );
}
