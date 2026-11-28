import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { atOn, daysAhead } from '@convex/lib/plan';
import { wallClock } from '@convex/lib/time';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { DayStrip } from '@/components/day-strip';
import { DateTimeField, Field, Section } from '@/components/form';
import { Appear, slide } from '@/components/motion';
import { Sheet } from '@/components/sheet';
import { duration, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNudge } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { CrewNotifyButton } from '@/screens/crew';
import { TZ } from '@/screens/plans/cards';
import { optionPrice } from '@/screens/vote/options';
import { formatDay, formatShort } from '@/utils/format';
import { guestToken, saveName } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { publicUrl, shareLink } from '@/utils/share';
import { syncPushToken } from '@/utils/push';
import { cardUrl } from '@/utils/site';

type Plan = NonNullable<FunctionReturnType<typeof api.plans.get>>;

/** Option B text (SHARING.md): short option lines that fit WhatsApp poll options, link at the end. */
export function planText(plan: Plan, link: string, age: number | undefined) {
  const lines = plan.options.map((o, i) => {
    const deal = o.deal && dealFor(o.deal, age)?.deal;
    const detail = [formatShort(o.startsAt), optionPrice(o), deal ? t('feed.deal', { count: deal.minGroupSize, perk: deal.perk }) : null]
      .filter(Boolean)
      .join(', ');
    return `${i + 1}) ${o.title}${o.placeName ? ` @ ${o.placeName}` : ''} – ${detail}`;
  });
  return [t('share.textHeadline'), ...lines, t('share.textTip'), `${t('share.textLink')} ${link}`].join('\n');
}

async function shareImageAndText(token: string, text: string): Promise<'shared' | 'fallback'> {
  if (process.env.EXPO_OS === 'web') {
    const blob = await (await fetch(cardUrl(token))).blob();
    const file = new window.File([blob], 'mitda.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text }).catch(() => {});
      return 'shared';
    }
    // Desktop browsers can't share files: copy the text and open the image to save.
    await Clipboard.setStringAsync(text);
    window.open(cardUrl(token), '_blank');
    return 'fallback';
  }
  // The share sheet takes one file, so the text goes to the clipboard first (pasted into the poll).
  await Clipboard.setStringAsync(text);
  const image = await File.downloadFileAsync(cardUrl(token), new File(Paths.cache, `mitda-${token}.png`), { idempotent: true });
  await Sharing.shareAsync(image.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('share.b') });
  return 'fallback';
}

/**
 * "Sag mir, wenn jemand abstimmt": the planner's push per voter (convex/plans.ts `vote`) needs the OS permission, and
 * this is the moment it makes sense to ask. Native and signed in only (guests get the sign-in nudge when the sheet
 * closes); gone once the answer is given, whichever it was.
 */
function NotifyMeButton({ onAllowed }: { onAllowed: () => void }) {
  const [askable, setAskable] = useState(false);
  useEffect(() => {
    Notifications.getPermissionsAsync().then((p) => setAskable(!p.granted && p.canAskAgain), () => {});
  }, []);
  if (!askable) return null;
  const onPress = async () => {
    const { granted } = await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }));
    setAskable(false);
    if (!granted) return;
    syncPushToken();
    haptic.success();
    onAllowed();
  };
  // Known only after the permission check: fades in instead of popping.
  return (
    <Appear>
      <Button variant="tonal" icon="bell" label={t('share.notify')} onPress={onPress} />
    </Appear>
  );
}

/**
 * "Wann?" (SHARING.md "Places in a plan"): a place has no time of its own, so the planner says when the group would
 * go. The plan already has tonight (`defaultAt`), so nothing here must be answered; a pick moves it (`plans.setAt`) and
 * shows at once. The day is one of the next seven, the time the platform's own picker.
 */
function When({ plan, onPick }: { plan: Plan & { at: number }; onPick: (at: number) => void }) {
  // Fixed per mount: the days don't shift under the thumb.
  const [now] = useState(Date.now);
  const day = daysAhead(plan.at, now, TZ);
  const clock = wallClock(plan.at, TZ);
  const days = Array.from({ length: 7 }, (_, i) => ({
    value: String(i),
    label: i === 0 ? t('feed.range.tonight') : i === 1 ? t('feed.range.tomorrow') : formatDay(atOn(now, TZ, i, 12)),
  }));
  // The planner decides: a place that is closed then stays in the plan, we only say what its opening hours say.
  const closed = plan.options.filter((o) => o.closed).map((o) => o.title);
  return (
    <Section title={t('planPlace.when')} footer={closed.length > 0 ? t('planPlace.closedAt', { places: closed.join(', ') }) : undefined}>
      {/* The strip pads its days itself; this is the row's inset from the card's edge. */}
      <View style={{ padding: space.sm }}>
        <DayStrip options={days} value={String(day)} onChange={(d) => onPick(atOn(now, TZ, Number(d), clock.h, clock.min))} label={t('planPlace.day')} />
      </View>
      <DateTimeField
        mode="time"
        label={t('planPlace.time')}
        // The field speaks device time, the plan city time: hand it the city's hour and minute, and read them back the same way.
        value={new Date(now).setHours(clock.h, clock.min, 0, 0)}
        onChange={(ms) => onPick(atOn(now, TZ, day, new Date(ms).getHours(), new Date(ms).getMinutes()))}
      />
    </Section>
  );
}

/** Share sheet after composing (SHARING.md): A = vote link, primary; B = image & text, muted but always there. */
export function ShareSheet({ token }: { token: string }) {
  const router = useRouter();
  const [device] = useState(guestToken);
  // With the device's token, so a planner without an account is known as the planner (`mine`).
  const plan = useQuery(api.plans.get, { token, guestToken: device });
  const setPlanName = useMutation(api.plans.setName);
  const { isAuthenticated } = useConvexAuth();
  const [note, setNote] = useState<{ text: string; error?: boolean }>();
  // "Von wem kommt die Einladung?": only a planner whose name nobody knows yet is asked (`useSharePlan` sends it otherwise).
  const [from, setFrom] = useState<string>();
  const saveFrom = () => {
    const name = from?.trim();
    if (!name) return;
    saveName(name);
    setPlanName({ token, guestToken: device, name }).catch(() => {
      haptic.error();
      setNote({ text: t('plans.actionError'), error: true });
    });
  };
  // "Wann?": the pick shows at once; a refusal (a time long past) puts the plan's own time back.
  const setPlanAt = useMutation(api.plans.setAt);
  const [at, setAt] = useState<number>();
  const pickAt = (next: number) => {
    setNote(undefined);
    setAt(next);
    setPlanAt({ token, guestToken: device, at: next }).catch(() => {
      haptic.error();
      setAt(undefined);
      setNote({ text: t('planPlace.whenError'), error: true });
    });
  };
  const path = `/v/${token}`;
  const { age } = useAge();
  const latestNudge = useNudge();
  const nudge = useRef(latestNudge);
  useEffect(() => {
    nudge.current = latestNudge;
  });
  // The plan is saved: once this sheet is closed, offer an account (not on top of the share sheet).
  useEffect(() => () => void setTimeout(() => nudge.current('plan'), duration.small), []);

  const shareB = async () => {
    if (!plan) return;
    try {
      const result = await shareImageAndText(token, planText(plan, publicUrl(path), age));
      if (result === 'fallback') {
        haptic.success();
        setNote({ text: process.env.EXPO_OS === 'web' ? t('share.copiedWeb') : t('share.copied') });
      }
    } catch {
      haptic.error();
      setNote({ text: t('share.error'), error: true });
    }
  };

  return (
    // The rare brand moment: the plan exists.
    <Sheet
      kind="moment"
      hero={<BrandMark kind="symbol" size={56} />}
      title={t('share.headline')}
      // A note, not a toast: the sheet stays open and would cover one.
      status={note ?? {}}
      actions={
        <>
          {/* The link is the one filled action (PRODUCT §3 P2); the rest sits below as the quiet alternatives. */}
          <Button icon="share" label={t('share.a')} onPress={() => shareLink(path, t('vote.shareTitle'))} />
          <Button variant="tonal" icon="vote" label={t('share.openVote')} onPress={() => router.replace({ pathname: '/v/[token]', params: { token } })} />
          {/* Only with a crew: one push with the vote link to the people you usually plan with (docs/tech/SOCIAL.md). */}
          <CrewNotifyButton token={token} />
          {process.env.EXPO_OS !== 'web' && isAuthenticated ? <NotifyMeButton onAllowed={() => setNote({ text: t('share.notifyOn') })} /> : null}
          {/* The two above it come a moment after the sheet (the crew, the permission check): it slides down for them. */}
          <Animated.View layout={slide}>
            <Button variant="plain" icon="image" label={t('share.b')} onPress={shareB} />
          </Animated.View>
        </>
      }>
      {/* Only a plan with a place, only its planner, and only until the first answer: a vote is a yes to that time. */}
      {plan?.mine && plan.at !== null && plan.status === 'open' && plan.answered === 0 ? (
        <Appear>
          <When plan={{ ...plan, at: at ?? plan.at }} onPick={pickAt} />
        </Appear>
      ) : null}
      {/* Stays once typed in (the name is live on the plan by then), so the sheet doesn't jump and it can be corrected. */}
      {plan?.mine && (plan.creatorName === null || from !== undefined) ? (
        <Appear>
          <Section>
            <Field label={t('share.from')} value={from ?? ''} onChangeText={setFrom} onDone={saveFrom} placeholder={t('vote.namePlaceholder')} autoCapitalize="words" maxLength={30} />
          </Section>
        </Appear>
      ) : null}
    </Sheet>
  );
}
