import { useConvexAuth, useQuery } from 'convex/react';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import { CITY_TZ, endOf, sameNight } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { LegalNote } from '@/components/legal';
import { Appear, skeletonOut, slide, Swap } from '@/components/motion';
import { pageBottom, pageContent, PageTitle } from '@/components/page';
import { DetailMissing } from '@/components/detail';
import { useGoBack } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebHomeMark } from '@/components/web-home-mark';
import { brandSurface, MaxContentWidth, MaxWideWidth, noBarTitle, space, WideBreakpoint } from '@/constants/theme';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { WayHome } from '@/screens/home';
import { usePlanActions } from '@/screens/plans/actions';
import { track } from '@/utils/funnel';
import { guestToken, rememberPlan } from '@/utils/guest';
import { nightWeekday } from '@/utils/night';

import { AboutMitda } from './about';
import { NameBar } from './name-bar';
import { NextStep } from './next-step';
import { body, bold, optionPath, useVote, VoteOptions, web } from './options';

// Plain web CSS: react-native-web passes it through. Typed loosely because RN's ViewStyle has no gradients.
const webOnly = (style: Record<string, unknown>) => style as ViewStyle;

/** Guest vote page (docs/tech/SHARING.md, option A). Works on web without an account or install. */
export function VotePage({ token }: { token: string }) {
  const goBack = useGoBack();
  const shareLink = useShareLink();
  const [me] = useState(guestToken);
  const plan = useQuery(api.plans.get, { token, guestToken: me });
  const { isAuthenticated } = useConvexAuth();
  const vote = useVote(token, plan);
  const actions = usePlanActions();
  const [now] = useState(Date.now);
  const insets = useSafeAreaInsets();
  // A desktop window: the poster's headline on the left, the vote beside it (BRAND.md "Reference look"), not one phone
  // column in a sea of pink.
  const width = useWindowDimensions().width;
  const wide = web && width >= WideBreakpoint;
  // An opened plan shows up in the "Pläne" tab of this device, voted or not.
  const found = !!plan;
  const mine = !!plan?.mine;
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

  const open = plan.status === 'open';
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
      : // The weekday of the evening, also for what starts after midnight.
        t('vote.posterDay', { day: nightWeekday(first) });
  // The poster line stays short (BRAND.md: at most two lines); who asks goes into the line under it.
  const headline = winner ? t('vote.fixedOn', { title: winner.title }) : question;
  const from = plan.creatorName && !plan.mine ? plan.creatorName : null;
  // What this person answered, once it is on its way (not while it waits for their name).
  const answered = open && !vote.nameMissing && (vote.out || vote.picks.length > 0);
  const said = !answered
    ? t(!open ? 'vote.closed' : plan.mine ? 'vote.introMine' : from ? 'vote.introFrom' : 'vote.intro', { name: from })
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
  const share = async (text = t('vote.shareTitle')) => {
    track('share');
    await shareLink(`/v/${token}`, text);
  };

  // Narrow: one column. Wide: these two sit side by side.
  const column = (style: ViewStyle, children: ReactNode) => (wide ? <View style={style}>{children}</View> : children);

  const leave = goBack;

  return (
    <ThemedView
      style={[{ flex: 1 }, web && webOnly({ backgroundImage: brandSurface.gradientSoft, backgroundColor: brandSurface.flamingo, overflow: 'hidden' })]}
      // @ts-expect-error react-native-web prop: sets data-brand, which switches semantic colours to ink-on-pink (global.css)
      dataSet={web ? { brand: 'surface' } : undefined}>
      {/* The web page is the poster: no app header on top of it. Browser back works. */}
      <Stack.Screen options={{ title: t('vote.title'), headerTitle: noBarTitle, headerShown: !web }} />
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
            eyebrow={
              // The poster is always flamingo, so always the light (ink) wordmark.
              web ? <WebHomeMark scheme="light" spaced /> : undefined
            }>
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
              <VoteOptions plan={plan} vote={vote} onShare={share} />
            </Animated.View>

            {homeFrom ? (
              <Appear>
                <WayHome from={homeFrom} after={homeAfter} title={winner?.title} target={winner ? optionPath(winner) : undefined} />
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
              <Animated.View layout={slide}>
                <Button
                  // Next to "Festmachen" the quiet one (iOS keeps its tonal pair).
                  variant={plan.mine && open && !canFix ? main : canFix && !ios ? 'plain' : 'tonal'}
                  icon="share"
                  label={t(plan.mine ? 'action.share' : 'vote.invite')}
                  onPress={() => share()}
                />
              </Animated.View>
            </Animated.View>

            {/* Below the plan, once the answer is in: what a voter does next (web; the app shows the nudge sheet instead,
                `useNudge`). A card in the page, never over the options: voting goes on undisturbed. Then what mitda is,
                for a friend who came by link (not the planner, who knows). */}
            <NextStep plan={plan} vote={vote} />
            {isAuthenticated || plan.mine ? null : <AboutMitda />}

            {/* Last and quiet: the way out. */}
            {plan.mine ? (
              <Animated.View layout={slide}>
                <Button variant="plain" tone="destructive" icon="trash" label={t('plans.delete')} onPress={() => actions.remove(plan, leave)} />
              </Animated.View>
            ) : vote.voted || vote.out || !web ? (
              // On the web it comes with the first answer.
              <Appear>
                <Button variant="plain" tone="secondaryLabel" label={t('plans.leave')} onPress={() => actions.remove(plan, leave)} />
              </Appear>
            ) : null}
            {/* Guests type their name here without an account: say where the data rules are. */}
            <Animated.View layout={slide}>
              <LegalNote style={body} />
            </Animated.View>
          </>,
        )}
      </ScrollView>
      {/* Tap first, name second: asked only once an answer waits for it. */}
      {open && vote.nameMissing ? <NameBar vote={vote} /> : null}
    </ThemedView>
  );
}
