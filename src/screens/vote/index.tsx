import { useConvexAuth, useQuery } from 'convex/react';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { isTonight } from '@convex/lib/plan';
import { DEFAULT_EVENT_MS } from '@convex/lib/weather';
import { AvatarStack } from '@/components/avatar-stack';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { LegalNote } from '@/components/legal';
import { Appear, skeletonOut, slide, Swap } from '@/components/motion';
import { pageContent, PageTitle } from '@/components/page';
import { DetailState } from '@/components/screen-state';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { brandSurface, MaxContentWidth, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { WayHome } from '@/screens/home';
import { usePlanActions } from '@/screens/plans/actions';
import { TZ } from '@/screens/plans/cards';
import { formatLong } from '@/utils/format';
import { track } from '@/utils/funnel';
import { guestToken, rememberPlan } from '@/utils/guest';
import { shareLink } from '@/utils/share';

import { AboutMitda } from './about';
import { NameBar } from './name-bar';
import { NextStep, NextStepBar } from './next-step';
import { body, bold, optionPath, useVote, VoteOptions, web } from './options';

// Plain web CSS: react-native-web passes it through. Typed loosely because RN's ViewStyle has no gradients.
const webOnly = (style: Record<string, unknown>) => style as ViewStyle;

/** Guest vote page (docs/tech/SHARING.md, option A). Works on web without an account or install. */
export function VotePage({ token }: { token: string }) {
  const router = useRouter();
  const toast = useToast();
  const [me] = useState(guestToken);
  const plan = useQuery(api.plans.get, { token, guestToken: me });
  const { isAuthenticated } = useConvexAuth();
  const vote = useVote(token, plan);
  const actions = usePlanActions();
  const [now] = useState(Date.now);
  // Room for the spheres next to the column (the big one shows 240 wide), so they never sit behind text.
  const beside = useWindowDimensions().width >= MaxContentWidth + 480;
  // An opened plan shows up in the "Pläne" tab of this device, voted or not.
  const found = !!plan;
  const mine = !!plan?.mine;
  useEffect(() => {
    if (!found) return;
    rememberPlan(token);
    // The funnel is about the friends: the planner looking at their own plan is not an open.
    if (!mine) track('open');
  }, [found, mine, token]);
  const [barClosed, setBarClosed] = useState(false);

  if (!plan) {
    return (
      // Loading → the plan: the skeleton fades out over it (MOTION.md §3).
      <Animated.View exiting={skeletonOut} style={{ flex: 1 }}>
        <DetailState
          loading={plan === undefined}
          notFound={{ title: t('vote.notFound'), back: t('common.back'), onBack: () => router.replace('/') }}
        />
      </Animated.View>
    );
  }

  const open = plan.status === 'open';
  // Fixed: the way home from the winner, until its evening is over (docs/tech/TRANSIT.md "Plans").
  const winner = plan.options.find((o) => o._id === plan.winnerId);
  const homeAfter = winner ? (winner.endsAt ?? winner.startsAt + DEFAULT_EVENT_MS) : 0;
  const homeFrom = winner && !winner.cancelled && winner.lat != null && winner.lng != null && homeAfter > now ? { lat: winner.lat, lng: winner.lng } : undefined;
  // "Lena fragt: Wer ist am Freitag mitda?": who asks (not to the planner themself) and, when every option is on the
  // same evening (a night runs to 06:00, as `isTonight` has it), which one.
  const first = Math.min(...plan.options.map((o) => o.startsAt));
  const oneEvening = plan.options.length > 0 && plan.options.every((o) => isTonight(o.startsAt, first, TZ));
  const question = !oneEvening
    ? t('vote.headline')
    : isTonight(first, now, TZ)
      ? t('vote.headlineToday')
      : // The weekday of the evening, also for what starts after midnight.
        t('vote.headlineDay', { day: formatLong(first - 6 * 3600_000).split(',')[0] });
  const headline = plan.creatorName && !plan.mine ? t('vote.asks', { name: plan.creatorName, question }) : question;
  // What this person answered, once it is on its way (not while it waits for their name).
  const answered = open && !vote.nameMissing && (vote.out || vote.picks.length > 0);
  const said = !answered
    ? t(open ? 'vote.intro' : 'vote.closed')
    : vote.out
      ? t('vote.youOut')
      : t('vote.youIn', { what: plan.options.filter((o) => vote.picks.includes(o._id)).map((o) => o.title).join(', ') });
  const everyone = [...new Set([...plan.options.flatMap((o) => o.voters), ...plan.out])];
  const answeredLine = t('vote.answered', { who: people(everyone, plan.answered), count: plan.answered });
  // One main action per state: the planner fixes once there are votes and shares before; a voter's next step is `NextStep`.
  const main = web ? 'filled' : 'tonal';
  const canFix = plan.mine && open && plan.voters > 0;
  const share = async () => {
    track('share');
    // `shareLink` fires the haptic of a copy itself.
    if ((await shareLink(`/v/${token}`, t('vote.shareTitle'))) === 'copied') toast.show(t('action.copied'));
  };

  // The offer where the answer just landed (web, signed out, once per visit); closed, it is the card further down.
  const bar = web && open && !isAuthenticated && vote.fresh && !vote.nameMissing && !barClosed;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <ThemedView
      style={[{ flex: 1 }, web && webOnly({ backgroundImage: brandSurface.gradientSoft, backgroundColor: brandSurface.flamingo, overflow: 'hidden' })]}
      // @ts-expect-error react-native-web prop: sets data-brand, which switches semantic colours to ink-on-pink (global.css)
      dataSet={web ? { brand: 'surface' } : undefined}>
      {/* The web page is the poster: no app header on top of it. Browser back works. */}
      <Stack.Screen options={{ title: t('vote.title'), headerTitle: '', headerShown: !web }} />
      {/* The spheres only where no text runs: beside the column. On a phone the column is the screen, so there are none. */}
      {web && beside ? (
        <>
          <View
            aria-hidden
            pointerEvents="none"
            style={webOnly({ position: 'absolute', right: -80, top: -100, width: 320, height: 320, borderRadius: radius.full, backgroundImage: brandSurface.sphere })}
          />
          <View
            aria-hidden
            pointerEvents="none"
            style={webOnly({ position: 'absolute', right: 40, bottom: 40, width: 96, height: 96, borderRadius: radius.full, backgroundImage: brandSurface.sphereBlue })}
          />
        </>
      ) : null}
      {/* Not `Page`: the poster background sits behind the scroll view. Same column as every page. */}
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={pageContent}>
        <PageTitle
          title={winner ? t('vote.fixedHeadline') : headline}
          eyebrow={
            web ? (
              <Touchable accessibilityRole="link" accessibilityLabel="mitda" onPress={() => router.push('/')} style={{ alignSelf: 'flex-start', marginBottom: space.lg }}>
                {/* The poster is always flamingo, so always the light (ink) wordmark. */}
                <BrandMark kind="wordmark" size={112} scheme="light" />
              </Touchable>
            ) : undefined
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
        </PageTitle>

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
            <Button variant={plan.mine && open && !canFix ? main : 'tonal'} icon="share" label={t(plan.mine ? 'action.share' : 'vote.invite')} onPress={share} />
          </Animated.View>
        </Animated.View>

        {/* Below the plan: what a voter does next (web; the app shows the nudge sheet instead, `useNudge`), then what mitda is. */}
        {bar ? null : <NextStep plan={plan} vote={vote} />}
        {isAuthenticated ? null : <AboutMitda />}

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
      </ScrollView>
      {/* Tap first, name second: asked only once an answer waits for it. */}
      {open && vote.nameMissing ? <NameBar vote={vote} /> : bar ? <NextStepBar plan={plan} vote={vote} onClose={() => setBarClosed(true)} /> : null}
    </ThemedView>
  );
}
