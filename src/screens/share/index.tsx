import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { atOn, daysAhead } from '@convex/lib/plan';
import { CITY_TZ as TZ, wallClock } from '@convex/lib/time';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { DayStrip } from '@/components/day-strip';
import { DateTimeField, Field, ListRow, Section } from '@/components/form';
import { Appear, slide } from '@/components/motion';
import { Sheet } from '@/components/sheet';
import { control, duration, markSize, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNudge } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { CrewNotifyButton } from '@/screens/crew';
import { PlanThumb } from '@/screens/plans/items';
import { eveningDay, optionPrice } from '@/screens/vote/options';
import { perkFrom } from '@/utils/deal-note';
import { formatDay, formatShort, formatTime } from '@/utils/format';
import { track } from '@/utils/funnel';
import { guestToken, saveName } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { nameRefused } from '@/utils/names';
import { nightWeekday } from '@/utils/night';
import { publicUrl, shareLink } from '@/utils/share';
import { syncPushToken } from '@/utils/push';
import { cardUrl } from '@/utils/site';

type Plan = NonNullable<FunctionReturnType<typeof api.plans.get>>;
// Plans whose "Wann?" was already lined up with their first event this session (ShareSheet).
const aligned = new Set<string>();

/** One evening (SHARING.md "One evening, yes or no"): its day, then the stops in order: "Samstag", "19:00 Aaltra", … */
const eveningLines = (stops: NonNullable<Plan['evening']>['stops'], day: string) => [day, ...stops.flatMap((s) => (s.title ? `${formatTime(s.at)} ${s.title}` : []))];

/** Option B text (SHARING.md): short option lines that fit WhatsApp poll options, link at the end. */
function planText(plan: Plan, link: string, age: number | undefined) {
  // A yes/no on one evening is no poll: the stops and the link. The weekday, not "Heute": the text is read later too.
  if (plan.evening) return [t('ask.shareTitle'), ...eveningLines(plan.evening.stops, nightWeekday(plan.evening.stops[0].at)), `${t('share.textLink')} ${link}`].join('\n');
  const lines = plan.options.map((o, i) => {
    const mine = o.deal && dealFor(o.deal, age);
    const deal = mine?.deal;
    const detail = [formatShort(o.startsAt), optionPrice(o, true), // The whole group reads it: alcohol says its age.
      deal ? t('feed.deal', { count: deal.minGroupSize, perk: perkFrom(deal.perk, mine?.kind === 'full' ? mine.deal.ageMin : null) }) : null]
      .filter(Boolean)
      .join(', ');
    return `${i + 1}) ${o.title}${o.placeName ? ` @ ${o.placeName}` : ''} – ${detail}`;
  });
  return [t('vote.shareTitle'), ...lines, t('share.textTip'), `${t('share.textLink')} ${link}`].join('\n');
}

// The picture for the chat: the card in portrait (SHARING.md "Option B"). The link's preview stays the wide one.
const chatCardUrl = (token: string) => `${cardUrl(token)}&f=p`;

/** Counts as `planImage` once the system's share went out (SHARING.md "Measuring"): not when the web's was dismissed, not for the desktop's copy. */
async function shareImageAndText(token: string, text: string): Promise<'shared' | 'fallback'> {
  if (process.env.EXPO_OS === 'web') {
    const blob = await (await fetch(chatCardUrl(token))).blob();
    const file = new window.File([blob], 'mitda.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text }).then(() => track('planImage'), () => {});
      return 'shared';
    }
    // Desktop browsers can't share files: copy the text and open the image to save.
    await Clipboard.setStringAsync(text);
    window.open(chatCardUrl(token), '_blank');
    return 'fallback';
  }
  // The share sheet takes one file, so the text goes to the clipboard first (pasted into the poll).
  await Clipboard.setStringAsync(text);
  const image = await File.downloadFileAsync(chatCardUrl(token), new File(Paths.cache, `mitda-${token}.png`), { idempotent: true });
  await Sharing.shareAsync(image.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('share.b') });
  // shortcut: the sheet does not say whether it was dismissed, so a closed sheet counts too; share through an API that reports it when the link-versus-picture numbers decide something.
  track('planImage');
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
  const footer = [
    plan.options.some((o) => o.kind === 'event') ? t('planPlace.forPlaces') : null,
    closed.length > 0 ? t('planPlace.closedAt', { places: closed.join(', ') }) : null,
  ].filter(Boolean).join(' ');
  return (
    <Section title={t('planPlace.when')} footer={footer || undefined}>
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

/**
 * What the share sheet shows (SHARING.md): A = vote link, primary; B = image & text, muted but always there. As the
 * props of one `Sheet`, so the plan sheet (`/plan`) shows it as its own next step instead of opening a second sheet.
 * Without a token (the plan is not made yet) it asks for nothing and its content is not shown.
 */
export function useShareBody(made: string | undefined): ComponentProps<typeof Sheet> {
  const token = made ?? '';
  const router = useRouter();
  const [device] = useState(guestToken);
  // With the device's token, so a planner without an account is known as the planner (`mine`).
  const plan = useQuery(api.plans.get, made ? { token, guestToken: device } : 'skip');
  const setPlanName = useMutation(api.plans.setName);
  const { isAuthenticated } = useConvexAuth();
  const [note, setNote] = useState<{ text: string; error?: boolean }>();
  // "Von wem kommt die Einladung?": only a planner whose name nobody knows yet is asked (`useSharePlan` sends it otherwise).
  const [from, setFrom] = useState<string>();
  const saveFrom = () => {
    const name = from?.trim();
    if (!name) return;
    if (nameRefused(name)) return setNote({ text: nameRefused(name)!, error: true });
    saveName(name);
    setPlanName({ token, guestToken: device, name }).catch(() => {
      haptic.error();
      setNote({ text: t('common.error'), error: true });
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
  // A new plan's places start tonight (`useSharePlan`: the tray has no times), which reads wrong beside a fixed event on
  // another day (W17): the first time it is seen here, untouched and still today, they move to the first event's time.
  // shortcut: "first time" is once per token per app session; a later reopen of a plan still set to today checks again.
  const align = useEffectEvent(() => {
    if (!plan?.mine || plan.at === null || plan.status !== 'open' || plan.answered > 0 || aligned.has(token)) return;
    const now = Date.now();
    const first = plan.options.filter((o) => o.kind === 'event' && o.startsAt > now).sort((a, b) => a.startsAt - b.startsAt)[0];
    if (!first) return;
    aligned.add(token);
    // The query brings the new time; a refusal leaves tonight, which "Wann?" still changes.
    if (daysAhead(plan.at, now, TZ) === 0 && daysAhead(first.startsAt, now, TZ) > 0) setPlanAt({ token, guestToken: device, at: first.startsAt }).catch(() => {});
  });
  const loaded = plan !== undefined;
  useEffect(() => {
    if (loaded) align();
  }, [loaded]);
  // What the plan holds, as the plan sheet showed it (owner, 2026-12-13: a list of text was not it): one row each with
  // its picture. Events with their time and place; places get "Wann?" below. One evening: its stops in order, each with
  // its time, under the day word of the vote page's headline ("Heute", "Morgen", else the weekday).
  // Fixed per mount, like "Wann?": the day word doesn't change under the thumb.
  const [opened] = useState(Date.now);
  const rows = plan?.evening
    ? plan.evening.stops.flatMap((s) => (s.title ? [{ ...s, meta: formatTime(s.at) }] : []))
    : (plan?.options ?? []).map((o) => ({ ...o, meta: o.kind === 'event' ? [formatShort(o.startsAt), o.placeName].filter(Boolean).join(' · ') : undefined }));
  const path = `/v/${token}`;
  const { age } = useAge();
  const latestNudge = useNudge();
  const nudge = useRef(latestNudge);
  useEffect(() => {
    nudge.current = latestNudge;
  });
  // The plan is saved: once this sheet is closed, offer an account (not on top of the share sheet).
  const shared = useRef(false);
  useEffect(() => {
    shared.current = !!made;
  });
  useEffect(() => () => void (shared.current && setTimeout(() => nudge.current('plan'), duration.small)), []);

  // Copied instead (desktop web): the note says so, like option B's. Busy while the share sheet or the copy runs, and a
  // failed copy says so: the button never stays silently idle (W18).
  const [sharing, setSharing] = useState(false);
  const shareA = async () => {
    setNote(undefined);
    setSharing(true);
    const title = t(plan?.evening ? 'ask.shareTitle' : 'vote.shareTitle');
    try {
      if ((await shareLink(path, title, 'planLink')) === 'copied') setNote({ text: t('action.copied') });
    } catch {
      haptic.error();
      setNote({ text: t('share.error'), error: true });
    }
    setSharing(false); // not in a `finally`, and no `?:` in the try: the compiler skips a component with either
  };
  // Busy too: a second tap while the picture is drawn would open a second share sheet.
  const [sharingB, setSharingB] = useState(false);
  const shareB = async () => {
    if (!plan || sharingB) return;
    setSharingB(true);
    const copied = t(process.env.EXPO_OS === 'web' ? 'share.copiedWeb' : 'share.copied');
    try {
      const result = await shareImageAndText(token, planText(plan, publicUrl(path), age));
      if (result === 'fallback') {
        haptic.success();
        setNote({ text: copied });
      }
    } catch {
      haptic.error();
      setNote({ text: t('share.error'), error: true });
    }
    setSharingB(false);
  };

  // The rare brand moment: the plan exists.
  return {
    kind: 'moment',
    hero: <BrandMark kind="symbol" size={markSize.sm} />,
      // One evening asks one thing: "Frag deine Leute.", the link first, picture & text as the one quiet alternative.
    title: t(plan?.evening ? 'ask.sheetTitle' : 'share.headline'),
    body: plan?.evening ? eveningDay(plan.evening.stops[0].at, opened) : undefined,
      // A note, not a toast: the sheet stays open and would cover one.
    status: note ?? {},
    actions: (
        <>
          {/* The link is the one filled action (PRODUCT §3 P2); the rest sits below as the quiet alternatives. */}
          <Button icon="share" label={t('share.a')} busy={sharing} onPress={shareA} />
          {/* One evening (agreed mock-up v145, section B): only the link and picture & text. */}
          {plan?.evening ? null : (
            <>
              <Button variant="tonal" icon="vote" label={t('share.openVote')} onPress={() => router.replace({ pathname: '/v/[token]', params: { token } })} />
              {/* Only with a crew: one push with the vote link to the people you usually plan with (docs/tech/SOCIAL.md). */}
              <CrewNotifyButton token={token} />
              {process.env.EXPO_OS !== 'web' && isAuthenticated ? <NotifyMeButton onAllowed={() => setNote({ text: t('share.notifyOn') })} /> : null}
            </>
          )}
          {/* The two above it come a moment after the sheet (the crew, the permission check): it slides down for them. */}
          <Animated.View layout={slide}>
            <Button variant="plain" icon="image" label={t('share.b')} busy={sharingB} onPress={shareB} />
          </Animated.View>
        </>
    ),
    children: (
      <>
      {rows.length > 0 ? (
        // The plan loads a moment after the sheet: the rows fade in, what is under them glides.
        <Appear>
          <Section>
            {rows.map((o) => (
              <ListRow
                key={o._id}
                // No stock photo in a thumbnail (see `usePlanItems`); a picture from the venue's own page shows.
                leading={<PlanThumb item={{ id: o._id, kind: o.kind, image: o.noImage || o.credit?.license ? null : o.image, categories: o.categories, crop: o.crop }} size={control.md} />}
                meta={o.meta}
                title={o.title ?? ''}
                titleLines={2}
                accessory={null}
              />
            ))}
          </Section>
        </Appear>
      ) : null}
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
      </>
    ),
  };
}

/** `/share/<token>`: sharing a plan that already exists (an open vote on Pläne, "Noch mal?"). */
export function ShareSheet({ token }: { token: string }) {
  return <Sheet {...useShareBody(token)} />;
}
