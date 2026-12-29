import { useConvexAuth, useQuery } from 'convex/react';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import { planState } from '@convex/lib/plan';
import { CITY_TZ, endOf, sameNight } from '@convex/lib/time';
import { AddToCalendar } from '@/components/add-to-calendar';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { LegalNote } from '@/components/legal';
import { Appear, skeletonOut, slide, Swap, useHydrated } from '@/components/motion';
import { pageBottom, pageContent, PageTitle } from '@/components/page';
import { DetailMissing } from '@/components/detail';
import { useGoBack } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebHomeMark } from '@/components/web-home-mark';
import { WithAppBanner } from '@/components/app-banner';
import { LinkFoot, useLinkFrame } from '@/components/link-frame';
import { brandSurface, MaxContentWidth, MaxWideWidth, space, WideBreakpoint } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { WayHome } from '@/screens/home';
import { usePlanActions } from '@/screens/plans/actions';
import { planEntry } from '@/screens/plans/calendar';
import { formatDayDate } from '@/utils/format';
import { track } from '@/utils/funnel';
import { guestToken, rememberPlan } from '@/utils/guest';
import { people } from '@/utils/people';

import { AboutMitda } from './about';
import { EveningVote } from './evening';
import { ManageLink, useClaim } from './manage-link';
import { NameBar } from './name-bar';
import { NextStep } from './next-step';
import { body, bold, eveningDay, optionPath, useVote, VoteOptions, web, type PlanView } from './options';

// Plain web CSS: react-native-web passes it through. Typed loosely because RN's ViewStyle has no gradients.
const webOnly = (style: Record<string, unknown>) => style as ViewStyle;

/**
 * Guest vote page (docs/tech/SHARING.md, option A). Works on web without an account or install.
 * `initial`: the plan as the web server read it for the first HTML ("Server-rendered", same doc), without anything of
 * this viewer's (no picks, never `mine`). The live query takes over as soon as it answers; what is the viewer's own
 * then fades in over a page that is already there.
 */
export function VotePage({ token, initial }: { token: string; initial?: PlanView | null }) {
  const goBack = useGoBack();
  const framed = useLinkFrame();
  const shareLink = useShareLink();
  const [me] = useState(guestToken);
  const live = useQuery(api.plans.get, { token, guestToken: me });
  // The server's null can be a slow answer as much as a missing plan: only the live query says "not found".
  const plan = live === undefined ? (initial ?? undefined) : live;
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();
  const vote = useVote(token, plan);
  const actions = usePlanActions();
  useClaim(token);
  // Moves: a page left open past the evening says so instead of taking taps it can't send.
  const now = useNow();
  const insets = useSafeAreaInsets();
  // A desktop window: the poster's headline on the left, the vote beside it (BRAND.md "Reference look"), not one phone
  // column in a sea of pink. The server knows no width: its HTML is the one column, and so is the first client render.
  const width = useWindowDimensions().width;
  const hydrated = useHydrated();
  const wide = web && hydrated && width >= WideBreakpoint;
  // An opened plan shows up in the "Pläne" tab of this device, voted or not. Counted on the live answer, which knows
  // whether this is the planner.
  const found = !!live;
  const mine = !!live?.mine;
  useEffect(() => {
    if (!found) return;
    rememberPlan(token);
    // The funnel is about the friends: the planner looking at their own plan is not an open.
    if (!mine) track('open');
  }, [found, mine, token]);
  if (!plan) {
    return (
      // Loading → the plan: the skeleton fades out over it (MOTION.md §3).
      <Animated.View exiting={skeletonOut} style={{ flex: 1 }}>
        <DetailMissing loading={plan === undefined} title={t('vote.notFound')} />
      </Animated.View>
    );
  }

  // Past: a link from weeks ago still opens, and says so instead of asking for a vote the server would refuse.
  const over = planState(plan, now) === 'over';
  const open = plan.status === 'open' && !over;
  const last = plan.evening?.stops.at(-1)?.at ?? (plan.options.length > 0 ? Math.max(...plan.options.map((o) => o.startsAt)) : null);
  // Over can also mean every option was taken down, with the date still ahead: then the page says closed, not past.
  const past = over && last !== null && last < now;
  // Fixed: the way home from the winner, until its evening is over (docs/tech/TRANSIT.md "Plans").
  const winner = plan.options.find((o) => o._id === plan.winnerId);
  const homeAfter = winner ? endOf(winner) : 0;
  const homeFrom = winner && !winner.cancelled && winner.lat != null && winner.lng != null && homeAfter > now ? { lat: winner.lat, lng: winner.lng } : undefined;
  // "Freitag. Wer ist mitda?" when every option is on the same evening (a night runs to 06:00), and under it who asks
  // (not to the planner themself).
  const first = Math.min(...plan.options.map((o) => o.startsAt));
  const oneEvening = plan.options.length > 0 && plan.options.every((o) => sameNight(o.startsAt, first, CITY_TZ));
  const question = !oneEvening
    ? t('vote.headline')
    : sameNight(first, now, CITY_TZ)
      ? t('vote.posterToday')
      : // "Morgen", else the weekday of the evening, also for what starts after midnight (the share sheet says the same).
        t('vote.posterDay', { day: eveningDay(first, now) });
  // The poster line stays short (BRAND.md: at most two lines); who asks goes into the line under it.
  const headline = winner ? t('vote.fixedOn', { title: winner.title }) : past ? t('ask.overTitle') : question;
  const from = plan.creatorName && !plan.mine ? plan.creatorName : null;
  // What this person answered, once it is on its way (not while it waits for their name).
  const answered = open && !vote.nameMissing && (vote.out || vote.picks.length > 0);
  // One evening asks one thing, so its lines are shorter (SHARING.md "One evening, yes or no").
  const intro = plan.evening ? (plan.mine ? 'ask.introMine' : from ? 'ask.from' : 'ask.intro') : plan.mine ? 'vote.introMine' : from ? 'vote.introFrom' : 'vote.intro';
  const said = !answered
    ? past
      ? t(plan.status === 'open' ? 'ask.over' : 'ask.wasOn', { date: formatDayDate(last) })
      : t(!open ? 'vote.closed' : intro, { name: from })
    : vote.out
      ? t('vote.youOut')
      : t('vote.youIn', { what: plan.options.filter((o) => vote.picks.includes(o._id)).map((o) => o.title).join(', ') });
  const everyone = [...new Set([...plan.options.flatMap((o) => o.voters), ...plan.out])];
  const answeredLine = t('vote.answered', { who: people(everyone, plan.answered), count: plan.answered });
  // One main action per state: the planner fixes once there are votes and shares before; a voter's next step is `NextStep`.
  // Filled on Android and web (COMPONENTS.md "Actions": one filled, the rest quiet); iOS keeps its tonal pair.
  const ios = process.env.EXPO_OS === 'ios';
  const main = ios ? 'tonal' : 'filled';
  const canFix = plan.mine && open && plan.voters > 0;
  // `text`: "Leute dazuholen" sends the deal's next goal with the link (SHARING.md "Deal progress").
  // No default value with a call in it: the compiler skips a component with one.
  const shareTitle = t(plan.evening ? 'ask.shareTitle' : 'vote.shareTitle');
  const share = async (text?: string) => {
    track('share');
    await shareLink(`/v/${token}`, text ?? shareTitle, 'planLink');
  };

  // Narrow: one column. Wide: these two sit side by side.
  const column = (style: ViewStyle, children: ReactNode) => (wide ? <View style={style}>{children}</View> : children);

  return (
    // No strip on this page (`QUIET`): this is for the top of a page opened cold from the link (`LinkTop`), above the poster.
    <WithAppBanner>
    <ThemedView
      style={[{ flex: 1 }, web && webOnly({ backgroundImage: brandSurface.gradientSoft, backgroundColor: brandSurface.flamingo, overflow: 'hidden' })]}
      // @ts-expect-error react-native-web prop: sets data-brand, which switches semantic colours to ink-on-pink (global.css)
      dataSet={web ? { brand: 'surface' } : undefined}>
      {/* The loading state blanked it. */}
      <Stack.Screen options={{ title: t('vote.title'), ...(framed && { headerShown: false }) }} />
      {/* Not `Page`: the poster background sits behind the scroll view. Same column as every page; Android adds the
          gesture bar's room (iOS insets the scroll view itself). */}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          pageContent,
          process.env.EXPO_OS === 'android' && { paddingBottom: pageBottom + insets.bottom },
          wide && { maxWidth: MaxWideWidth, flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.xxxl },
        ]}>
        {column(
          // The headline stays in view while the options scroll by.
          { flex: 1, ...webOnly({ position: 'sticky', top: space.xxxl }) },
          <PageTitle
            title={headline}
            // The poster is always flamingo, so always the light (ink) wordmark.
            eyebrow={<WebHomeMark scheme="light" spaced />}>
            {/* Each tap changes what it says: the line cross-fades. */}
            <Swap id={said}>
              {answered ? (
                // Instead of a toast: it stays, and it says how to change it. Read out when it changes.
                <View accessibilityLiveRegion="polite" style={{ gap: space.xxs }}>
                  <ThemedText style={bold}>{said}</ThemedText>
                  <ThemedText variant="subhead" tone="secondaryLabel" style={body}>
                    {t('vote.change')}
                  </ThemedText>
                </View>
              ) : (
                <ThemedText tone="secondaryLabel" style={body}>
                  {said}
                </ThemedText>
              )}
            </Swap>
            {/* Your friends, so the number is shown (PRODUCT §4). */}
            {plan.answered > 0 ? (
              <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <AvatarStack names={everyone} size="sm" max={5} />
                {/* Live: another friend answers, the line cross-fades. */}
                <Swap id={answeredLine} style={{ flex: 1 }}>
                  <ThemedText variant="subhead" tone="secondaryLabel" style={body}>
                    {answeredLine}
                  </ThemedText>
                </Swap>
              </Appear>
            ) : null}
          </PageTitle>,
        )}

        {column(
          { width: MaxContentWidth, flexShrink: 1, gap: pageContent.gap },
          <>
            {/* From here down everything slides (`slide`, `Appear`) when the lines above change with an answer: nothing jumps under the thumb. */}
            <Animated.View layout={slide} style={{ gap: space.md }}>
              <StatusLine text={vote.error} error />
              {plan.evening ? <EveningVote plan={plan} vote={vote} over={over} /> : <VoteOptions plan={plan} vote={vote} onShare={share} over={over} />}
            </Animated.View>

            {homeFrom ? (
              <Appear>
                <WayHome from={homeFrom} after={homeAfter} end={winner?.endsAt ?? undefined} title={winner?.title} target={winner ? optionPath(winner) : undefined} />
              </Appear>
            ) : null}

            {/* The plan's actions, one group right under the answers: the planner fixes once somebody has voted (the option in
                front wins) and shares before that; everyone else can bring more people. */}
            <Animated.View layout={slide} style={{ gap: space.sm }}>
              {/* The first vote makes the plan fixable: it fades in, the share button slides down. */}
              {canFix ? (
                <Appear>
                  <Button variant={main} icon="check" label={t('plans.fix')} onPress={() => actions.fix(plan)} />
                </Appear>
              ) : null}
              {/* Nobody is invited to an evening that is past. */}
              {over && plan.status === 'open' ? null : (
                <Animated.View layout={slide}>
                  <Button
                    // Next to "Festmachen" the quiet one (iOS keeps its tonal pair).
                    variant={plan.mine && open && !canFix ? main : canFix && !ios ? 'plain' : 'tonal'}
                    icon="share"
                    label={t(plan.mine ? 'action.share' : 'vote.invite')}
                    onPress={() => share()}
                  />
                </Animated.View>
              )}
              {/* Fixed, in the app: the date for the calendar (the web has it in `NextStep`). Nothing once it is over. */}
              {!web && winner && !winner.cancelled ? (
                <Appear>
                  <AddToCalendar variant="tonal" {...planEntry(token, winner, plan.evening?.stops)} />
                </Appear>
              ) : null}
            </Animated.View>

            {/* A planner without an account is only known by this browser: their own link keeps the plan theirs. Web
                only: the app keeps its identity in the keychain. */}
            {web && plan.mine && !authLoading && !isAuthenticated ? <ManageLink token={token} /> : null}

            {/* Below the plan, once the answer is in: what a voter does next (web; the app shows the nudge sheet instead,
                `useNudge`). A card in the page, never over the options: voting goes on undisturbed. Then what mitda is,
                for a friend who came by link (not the planner, who knows). */}
            {over ? null : <NextStep plan={plan} vote={vote} />}
            {isAuthenticated || plan.mine ? null : <AboutMitda />}

            {/* Last and quiet: the way out. */}
            {plan.mine ? (
              <Animated.View layout={slide}>
                <Button variant="plain" tone="destructive" icon="trash" label={t('plans.delete')} onPress={() => actions.remove(plan, goBack)} />
              </Animated.View>
            ) : vote.voted || vote.out || !web ? (
              // On the web it comes with the first answer.
              <Appear>
                <Button variant="plain" tone="secondaryLabel" label={t('plans.leave')} onPress={() => actions.remove(plan, goBack)} />
              </Appear>
            ) : null}
            {/* Guests type their name here without an account: say where the data rules are. */}
            <Animated.View layout={slide}>
              <LegalNote style={body} />
            </Animated.View>
            {/* Opened cold from the link: the same foot as every page from a link. */}
            <LinkFoot />
          </>,
        )}
      </ScrollView>
      {/* Tap first, name second: asked only once an answer waits for it. */}
      {open && vote.nameMissing ? <NameBar vote={vote} /> : null}
    </ThemedView>
    </WithAppBanner>
  );
}
