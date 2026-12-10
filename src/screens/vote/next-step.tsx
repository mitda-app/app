import { useSendEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react';
import { useConvexAuth } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { AddToCalendar } from '@/components/add-to-calendar';
import { LiveBlob } from '@/components/blob';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Field } from '@/components/form';
import { LegalNote } from '@/components/legal';
import { Appear, slide, Swap } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { CodeEntry, ProviderButtons } from '@/components/sign-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { blob, space } from '@/constants/theme';
import { t } from '@/i18n';
import { hasStore, visitorPlatform } from '@/utils/app-links';
import { track } from '@/utils/funnel';
import { store } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { magicLinkError } from '@/utils/magic-link';
import { planEntry } from '@/screens/plans/calendar';
import { people } from '@/utils/people';
import { publicUrl } from '@/utils/share';

import { body, bold, leaders, web, type PlanView, type useVote } from './options';
import { perkText } from '@convex/lib/perk';

// Holds this page's path while the sign-in offer shows: the emailed link comes back here (src/app/auth/link.tsx), and a sign-in that comes back (OAuth reloads the page) counts once as 'account'.
export const ASKED = 'mitda.next.asked';

type Props = { plan: PlanView; vote: ReturnType<typeof useVote> };

/**
 * The blob on top of the card, answering the answer (BRAND.md "The blob"): he cheers for a yes and for the fixed plan,
 * and droops for "can't come". The card sits on the flamingo poster: always the light halo.
 */
function Hero({ plan, vote }: Props) {
  const take = plan.winnerId ? 'fixed' : vote.out ? 'out' : 'in';
  return (
    <View style={{ alignItems: 'center' }}>
      <LiveBlob size={blob.size.card} act={take === 'out' ? 'droop' : 'cheer'} actKey={take} scheme="light" />
    </View>
  );
}

/**
 * The sign-in offer itself: what this plan gives you with an account (its deal first, else the result), where the vote
 * stands right now, and the shortest way in: one email field, with Google / Apple under it.
 */
function Offer({ plan, vote }: Props) {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState<string>();

  const winner = plan.options.find((o) => o._id === plan.winnerId);
  // The deal of what you picked (fixed: of what it became) is the one thing only an account can do: redeem it.
  const deal = (winner ? [winner] : plan.options.filter((o) => vote.picks.includes(o._id))).find((o) => o.deal && !o.cancelled)?.deal;
  const title = deal ? t('next.dealTitle', { perk: perkText(deal.perk) }) : winner ? t('next.keepTitle') : vote.out ? t('next.outTitle') : t('next.resultTitle');
  const text = deal ? t('next.dealBody') : winner ? t('next.keepBody') : t('next.resultBody');
  // Live, like the options above: the query moves it. In words, no count (PRODUCT §4), and a tie says so.
  // One evening has no front runner.
  const front = plan.evening ? [] : leaders(plan);
  const standing =
    front.length === 1 ? t('next.standingLead', { title: front[0].title }) : front.length > 1 ? t('next.standingTie', { titles: people(front.map((o) => o.title)) }) : null;

  const send = async () => {
    if (!email.trim() || pending) return;
    setError(undefined);
    const r = await sendMagicLink({ email: email.trim() });
    if (r.success) {
      track('signin');
      return setSentTo(email.trim());
    }
    setError(magicLinkError(r.userError));
  };
  const toast = useToast();
  const resend = async () => {
    if (!sentTo || pending) return;
    setError(undefined);
    const r = await sendMagicLink({ email: sentTo });
    if (r.success) return toast.show(t('ask.resent'));
    haptic.error();
    setError(magicLinkError(r.userError));
  };

  return (
    <>
      {/* The offer follows the answer (a pick with a deal, "can't come"): it cross-fades. */}
      <Swap id={title}>
        <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={bold}>
          {title}
        </ThemedText>
      </Swap>
      <View style={{ gap: space.xxs }}>
        <Swap id={text}>
          <ThemedText variant="subhead" tone="secondaryLabel" style={body}>
            {text}
          </ThemedText>
        </Swap>
        {standing ? (
          <Appear>
            <Swap id={standing}>
              <ThemedText variant="subhead" style={bold} accessibilityLiveRegion="polite">
                {standing}
              </ThemedText>
            </Swap>
          </Appear>
        ) : null}
      </View>
      {/* Sent: the form fades into the confirmation (keyed, so they are two blocks), and the lines below slide up. */}
      {sentTo ? (
        <Appear key="sent" style={{ gap: space.md }}>
          <View accessibilityLiveRegion="polite" style={{ gap: space.xxs }}>
            <ThemedText style={bold}>{t('auth.sentTitle')}</ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel" style={body}>
              {t('auth.sent', { email: sentTo })} {t('auth.sentSpam')}
            </ThemedText>
          </View>
          {/* The code from the same mail: the way in when the link opens in a mail app's own browser, which can't
              finish the sign-in this page started (CONVERSION.md "Known limits"). */}
          <CodeEntry email={sentTo} />
          <StatusLine text={error} error />
          {/* Nothing came, or the address was wrong: the two ways on, quiet under the code. */}
          <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.md }}>
            <Button variant="plain" label={t('ask.resend')} busy={pending} onPress={resend} />
            <Button
              variant="plain"
              label={t('auth.otherEmail')}
              onPress={() => {
                setError(undefined);
                setSentTo(undefined);
              }}
            />
          </Animated.View>
        </Appear>
      ) : (
        // The gap of the card around it.
        <Appear key="form" style={{ gap: space.md }}>
          <StatusLine text={error} error />
          {/* Email first: the web's one channel for the result (no push), and the only way in that stays on this page.
              An error line makes room above: it glides down like the lines after it. */}
          <Animated.View layout={slide} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Field
                flush
                label={t('next.mailLabel')}
                value={email}
                onChangeText={setEmail}
                onSubmit={send}
                placeholder={t('auth.emailPlaceholder')}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
            </View>
            <Button label={t('next.send')} busy={pending} disabled={!email.trim()} onPress={send} />
          </Animated.View>
          {/* Carries the sign-in legal note itself. The poster is always flamingo: the light buttons. */}
          <Animated.View layout={slide}>
            <ProviderButtons scheme="light" onStart={() => track('signin')} />
          </Animated.View>
        </Appear>
      )}
      <Animated.View layout={slide}>
        <ThemedText variant="caption" tone="secondaryLabel" style={[body, { textAlign: 'center' }]}>
          {t('next.trust')}
        </ThemedText>
      </Animated.View>
      {sentTo ? (
        <Appear>
          <LegalNote note="signIn" style={body} />
        </Appear>
      ) : null}
    </>
  );
}

/** Has this person answered (and is the answer on its way)? Also keeps `ASKED` and counts the offer and the account. */
function useSaid(plan: PlanView, vote: Props['vote']) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const said = !vote.nameMissing && (vote.voted || vote.out);
  const asked = web && said && !isLoading && !isAuthenticated;
  const path = `/v/${plan.token}`;
  useEffect(() => {
    if (asked) {
      // Once per browser and plan, however often the page comes back.
      if (store.get(ASKED) !== path) track('offer');
      store.set(ASKED, path);
    } else if (web && isAuthenticated && store.get(ASKED)) {
      store.set(ASKED, '');
      track('account');
    }
  }, [asked, isAuthenticated, path]);
  return said;
}

/**
 * What the web vote page offers once you have answered (docs/tech/CONVERSION.md): one card, one step. Signed out: an
 * account (`Offer`). Signed in: the app, where the same account already has this plan; on a desktop as a QR code for
 * the phone. Fixed: the winner for your calendar. Nothing before the answer, and nothing in the app (the nudge sheet
 * does this there).
 */
export function NextStep({ plan, vote }: Props) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const said = useSaid(plan, vote);

  if (!web || isLoading) return null;
  const winner = plan.options.find((o) => o._id === plan.winnerId);
  if (!said && !winner) return null;
  const calendar =
    winner && !winner.cancelled ? (
      <AddToCalendar {...planEntry(plan.token, winner, plan.evening?.stops)} />
    ) : null;
  // Fixed without an answer of yours: the date is all there is to take along.
  if (!said && !isAuthenticated) return calendar;
  if (!isAuthenticated) {
    return (
      // It arrives with the answer: it fades in instead of popping.
      <Appear>
        <Card>
          <Hero plan={plan} vote={vote} />
          <Offer plan={plan} vote={vote} />
          {calendar}
        </Card>
      </Appear>
    );
  }

  // The plan rides along: Play hands it to the fresh install (`storeUrlFor`), so it opens there even before the sign-in.
  const get = `/get?t=${plan.token}`;
  const phone = visitorPlatform();
  // No store for this phone yet: the line says so and there is no button.
  const inStore = hasStore(phone);
  return (
    <Appear>
      <Card>
        <Hero plan={plan} vote={vote} />
        <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={bold}>
          {t('next.appTitle')}
        </ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel" style={body}>
          {t(!inStore ? 'next.appSoon' : phone ? 'next.appBody' : 'next.appScan')}
        </ThemedText>
        {!inStore ? null : phone ? (
          <Button accessibilityRole="link" label={t('next.appCta')} onPress={() => router.push(get as Href)} />
        ) : (
          // A desktop can't install it: the phone's camera takes it from here.
          <QrCode value={publicUrl(get)} label={t('next.appQr')} />
        )}
        {calendar}
      </Card>
    </Appear>
  );
}
