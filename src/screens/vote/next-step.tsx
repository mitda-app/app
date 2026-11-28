import { useSendEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react';
import { useConvexAuth } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import { leading } from '@convex/lib/plan';
import { AddToCalendar } from '@/components/add-to-calendar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Field } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { LegalNote } from '@/components/legal';
import { Appear, slide, Swap } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { ProviderButtons } from '@/components/sign-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { brandSurface, colors, MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';
import { hasStore, visitorPlatform } from '@/utils/app-links';
import { track } from '@/utils/funnel';
import { store } from '@/utils/guest';
import { publicUrl } from '@/utils/share';

import { body, bold, optionPath, optionWhere, web, type PlanView, type useVote } from './options';

// Holds this page's path while the sign-in offer shows: the emailed link comes back here (src/app/auth/link.tsx), and a sign-in that comes back (OAuth reloads the page) counts once as 'account'.
export const ASKED = 'mitda.next.asked';

type Props = { plan: PlanView; vote: ReturnType<typeof useVote> };

/**
 * The sign-in offer itself: what this plan gives you with an account (its deal first, else the result), where the vote
 * stands right now, and the shortest way in: one email field, with Apple / Google beside it (`pinned`: behind one tap,
 * so the bar stays small).
 */
function Offer({ plan, vote, pinned, onClose }: Props & { pinned?: boolean; onClose?: () => void }) {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState<string>();
  const [providers, setProviders] = useState(!pinned);

  const winner = plan.options.find((o) => o._id === plan.winnerId);
  // The deal of what you picked (fixed: of what it became) is the one thing only an account can do: redeem it.
  const deal = (winner ? [winner] : plan.options.filter((o) => vote.picks.includes(o._id))).find((o) => o.deal && !o.cancelled)?.deal;
  const title = deal ? t('next.dealTitle', { perk: deal.perk }) : winner ? t('next.keepTitle') : vote.out ? t('next.outTitle') : t('next.resultTitle');
  const text = deal ? t('next.dealBody') : winner ? t('next.keepBody') : t('next.resultBody');
  // Live, like the options above: the query moves it.
  const lead = plan.status === 'open' && plan.voters > 0 ? leading(plan.options) : null;
  const standing = lead ? t('next.standing', { title: lead.title, count: lead.votes }) : null;

  const send = async () => {
    if (!email.trim() || pending) return;
    setError(undefined);
    const r = await sendMagicLink({ email: email.trim() });
    if (r.success) {
      track('signin');
      return setSentTo(email.trim());
    }
    const code = r.userError.error;
    setError(code === 'RATE_LIMITED' ? t('auth.errorTooMany') : code === 'OTHER_ERROR' ? t('auth.errorGeneric') : t('auth.errorEmail'));
  };

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        {/* The offer follows the answer (a pick with a deal, "can't come"): it cross-fades. */}
        <Swap id={title} style={{ flex: 1 }}>
          <ThemedText variant="headline" accessibilityRole="header" style={bold}>
            {title}
          </ThemedText>
        </Swap>
        {onClose ? <IconButton icon="close" label={t('next.close')} variant="plain" size="sm" onPress={onClose} /> : null}
      </View>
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
        <Appear key="sent">
          <View accessibilityLiveRegion="polite" style={{ gap: space.xxs }}>
            <ThemedText style={bold}>{t('auth.sentTitle')}</ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel" style={body}>
              {t('auth.sent', { email: sentTo })} {t('auth.sentSpam')}
            </ThemedText>
          </View>
        </Appear>
      ) : (
        // The gap of the card and the bar around it.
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
          {providers ? (
            // Carries the sign-in legal note itself.
            <Appear key="providers">
              <ProviderButtons onStart={() => track('signin')} />
            </Appear>
          ) : (
            <Appear key="more">
              <Button variant="plain" tone="secondaryLabel" label={t('next.providers')} accessibilityState={{ expanded: false }} style={{ alignSelf: 'center' }} onPress={() => setProviders(true)} />
            </Appear>
          )}
        </Appear>
      )}
      <Animated.View layout={slide}>
        <ThemedText variant="caption" tone="secondaryLabel" style={[body, { textAlign: 'center' }]}>
          {t('next.trust')}
        </ThemedText>
      </Animated.View>
      {providers && !sentTo ? null : (
        <Appear>
          <LegalNote note="signIn" style={body} />
        </Appear>
      )}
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
      <AddToCalendar id={winner._id} path={optionPath(winner)} title={winner.title} startsAt={winner.startsAt} endsAt={winner.endsAt} location={optionWhere(winner) ?? undefined} />
    ) : null;
  // Fixed without an answer of yours: the date is all there is to take along.
  if (!said && !isAuthenticated) return calendar;
  if (!isAuthenticated) {
    return (
      // It arrives with the answer: it fades in instead of popping.
      <Appear>
        <Card>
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
        <ThemedText variant="headline" accessibilityRole="header" style={bold}>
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

/**
 * The same offer at the moment the answer lands, pinned to the bottom where the name bar just was: that is where the
 * eyes and the thumb are, and the card further down is rarely scrolled to. Closing it leaves the card (`NextStep`).
 */
export function NextStepBar({ plan, vote, onClose }: Props & { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  // The card is not mounted while the bar shows: the bar counts the offer instead.
  useSaid(plan, vote);
  return (
    <Appear style={{ borderTopWidth: 1, borderTopColor: colors.separator, backgroundColor: brandSurface.flamingo }}>
      <View style={{ width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: space.lg, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.md }}>
        <Offer plan={plan} vote={vote} pinned onClose={onClose} />
      </View>
    </Appear>
  );
}
