import { useConvexAuth, useQuery } from 'convex/react';
import * as Application from 'expo-application';
import * as Linking from 'expo-linking';
import { useIsFocused, useNavigation, usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { DAY } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Block } from '@/components/card';
import { IconButton } from '@/components/icon-button';
import { ListRow, Section, ThumbIcon } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear, Swap, useHydrated } from '@/components/motion';
import { pageContent } from '@/components/page';
import { TitledScreen, useTitleScroll, type TitleInset } from '@/components/screen-title';
import { Gains, MailWay, ProviderButtons } from '@/components/sign-in';
import { Skeleton, SkeletonRows } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { WavingHand } from '@/components/waving-hand';
import { avatar, markSize, radius, space, useBrand, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useHomeStop } from '@/hooks/use-home';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { usePushSettings } from '@/hooks/use-push-settings';
import { useTabUse } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { languageName } from '@/screens/account/language';
import { appearanceName } from '@/screens/account/mine';
import { RevierBlock, useReach, useRevier } from '@/screens/account/revier';
import { SignOff, WINDOWS } from '@/screens/account/sign-off';
import { signInSummary } from '@/screens/account/sign-ins';
import { InterestStrip } from '@/screens/account/stickers';
import { useTermsDue } from '@/screens/legal/sheets';
import { useHereRows } from '@/screens/here/konto';
import { monthNames } from '@/utils/format';
import { trackUse } from '@/utils/funnel';
import { invitedBy, savePendingInvite } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { knownStoreUrl } from '@/utils/own-store';
import { savedAppearance, savedLanguage } from '@/utils/prefs';
import { writeReviewUrl } from '@/utils/review';
import { learn, useTip } from '@/utils/tips';

const native = process.env.EXPO_OS !== 'web';
const platform = process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android' ? process.env.EXPO_OS : undefined;
// The store's review page: only in the app (docs/tech/REVIEWS.md). A build made without the store links still knows
// Play by its package id; the App Store's link needs a number it doesn't have, so there the row waits for the link.
const rateUrl = platform && writeReviewUrl(platform, knownStoreUrl(platform, Application.applicationId));

/** "Seit November dabei": the month the account was made in, with its year once that is not this one. */
function since(created: number, now: number) {
  if (now - created < DAY) return t('konto.sinceToday');
  const made = new Date(created);
  const month = monthNames[made.getMonth()];
  return t('konto.since', { month: made.getFullYear() === new Date(now).getFullYear() ? month : `${month} ${made.getFullYear()}` });
}

/** The state line of "Mitteilungen". While it loads a blank keeps the line's room. */
function pushState(push: ReturnType<typeof usePushSettings>, guest: boolean) {
  if (guest) return t('konto.pushGuest');
  if (push.loading) return ' ';
  if (push.off) return t('konto.pushOff');
  const on = push.kinds.filter((k) => push.on(k)).length;
  if (on === push.kinds.length) return t('konto.pushAll');
  return on === 0 ? t('konto.pushNone') : t('konto.pushSome', { on, all: push.kinds.length });
}

/** The state line of "App": appearance and language; the web has only the language. */
function appState() {
  const [look, language] = [savedAppearance(), savedLanguage()];
  if (!native) return languageName(language);
  return look === 'system' && language === 'system' ? t('konto.appSystem') : `${appearanceName(look)} · ${languageName(language)}`;
}

/**
 * Konto's stage (mock-up docs/design/mockups/konto-head-2.html; owner, 2026-12-13): the poster surface as a band from
 * the screen's top to rounded bottom corners, in the tab title's place. Who you are stands on it, or the question and
 * the ways in. The one poster inside a tab (BRAND.md).
 */
function Stage({ inset, children }: { inset: TitleInset; children: ReactNode }) {
  const p = usePoster();
  // RN renders CSS gradients natively since 0.80; the type still lacks them.
  const bg = { backgroundColor: p.bg, backgroundImage: p.gradient } as ViewStyle;
  return (
    <View
      style={[
        // Up under the status bar (iOS's scroll view has already left that room) and out to the page's edges.
        { marginTop: inset.scrollTop - inset.top, marginHorizontal: -space.lg, paddingTop: inset.top, paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.md },
        { borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, borderCurve: 'continuous', overflow: 'hidden' },
        bg,
      ]}>
      {children}
    </View>
  );
}

/**
 * You, on the stage: the hand, "Lena ist mitda." and since when, then your interests as stickers. The name opens its
 * sheet, the stickers theirs. The hand waves when the tab is opened and when it is tapped.
 */
function Me({ name, created, interests, now }: { name?: string; created: number; interests: ReturnType<typeof interestsOf>; now: number }) {
  const p = usePoster();
  const [wave, setWave] = useState(1);
  const tab = useNavigation().getParent();
  useEffect(() => tab?.addListener('focus', () => setWave((n) => n + 1)), [tab]);
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {/* A small thing to find: tap the hand and it waves back. Nothing a screen reader needs. */}
        <Touchable
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          onPress={() => {
            haptic.tap();
            setWave((n) => n + 1);
          }}>
          <WavingHand size={markSize.sm} wave={wave} />
        </Touchable>
        <Touchable href={'/profile-name' as Href} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            {/* Renamed in its sheet while the page shows above it: the line cross-fades in place. */}
            <Swap id={name ?? ''}>
              <ThemedText variant="displaySmall" accessibilityRole="header" style={{ color: p.fg }}>
                {name ? t('setup.isIn', { name }) : t('setup.youAreIn')}
              </ThemedText>
            </Swap>
            <ThemedText variant="subhead" style={{ color: p.muted }}>
              {since(created, now)}
            </ThemedText>
          </View>
          <Icon name="chevron" size="inline" color={p.muted} />
        </Touchable>
      </View>
      <InterestStrip interests={interests} on={p.muted} />
    </View>
  );
}

/**
 * Signed out, in `Me`'s place on the stage (konto-head-5.html, "B after"; owner, 2026-12-13): the same line as a
 * question, "Bist du mitda?", with one line under it where `Me` says since when, then what an account gets you, and
 * the ways in. A guest who opened someone's crew link reads whose instead ("Lena ist schon mitda."). Signing in
 * answers the question in place: the page stays, the line turns into the name and the hand waves. A guest's interests
 * are on "Für dich".
 */
function Guest() {
  const router = useRouter();
  const pathname = usePathname();
  const p = usePoster();
  // Read once hydrated: the server's page knows no device.
  const token = useHydrated() ? invitedBy() : undefined;
  // Null for a link that is gone: then the plain line stays.
  const by = useQuery(api.crew.invite, token ? { token } : 'skip')?.name;
  const mail = () => {
    haptic.tap();
    // Web: the emailed link opens a fresh page; `ResumeInvite` leads back here.
    if (process.env.EXPO_OS === 'web') savePendingInvite(pathname);
    router.push('/welcome?email=1' as Href);
  };
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <WavingHand size={markSize.sm} wave={0} />
        <View style={{ flex: 1, gap: space.xxs }}>
          <ThemedText variant="displaySmall" accessibilityRole="header" style={{ color: p.fg }}>
            {t('welcome.title')}
          </ThemedText>
          {/* As tall as the picture from the start, so the name arriving moves nothing. */}
          <Swap id={by ?? ''} style={{ minHeight: avatar.size.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {by ? <AvatarStack names={[by]} size="sm" on={{ fill: p.card, ring: p.bg }} /> : null}
            <ThemedText variant={by ? 'label' : 'subhead'} style={{ flex: 1, color: by ? p.fg : p.muted }}>
              {by ? t('konto.guestBy', { name: by }) : t('konto.guestSub')}
            </ThemedText>
          </Swap>
        </View>
      </View>
      {/* A hairline sets the question apart from its reasons (owner, 2026-12-16). */}
      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: p.card }} />
      <Gains fg={p.fg} muted={p.muted} />
      <ProviderButtons more={<MailWay fg={p.fg} muted={p.muted} onPress={mail} />} />
    </>
  );
}

/**
 * The one question at a time (today: where home is), on the brand's soft container. It goes when it is answered or
 * closed, and "Hinweise wieder zeigen" brings a closed one back. Never a row that says "Nicht angegeben".
 */
function AskHome() {
  const brand = useBrand();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: brand.accentContainer, paddingRight: space.xs }}>
      <Touchable href={'/home' as Href} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
        <ThumbIcon icon="home" light="act" />
        <View style={{ flex: 1, gap: space.xxs }}>
          <ThemedText variant="headline" tone="onAccentContainer">
            {t('konto.ask.home.title')}
          </ThemedText>
          <ThemedText variant="subhead" tone="onAccentContainer">
            {t('konto.ask.home.body')}
          </ThemedText>
        </View>
      </Touchable>
      <IconButton
        icon="close"
        variant="plain"
        color={brand.onAccentContainer}
        label={t('konto.ask.close')}
        onPress={() => {
          haptic.select();
          learn('askHome');
        }}
      />
    </View>
  );
}

/**
 * Konto (mock-ups docs/design/mockups/konto-rework.html, guest-rework-2.html): who you are, then three titled blocks
 * whose rows lead with a quiet tile, red where something needs you: "Du" (Für dich, Mitteilungen, Konto & Daten, each with its state), "Dein
 * Revier" (where you have been), "mitda" (App, rate, feedback, legal, the door for venues), and at
 * the foot the city, with one window lit per place you have been to. Signing out and deleting live behind "Konto &
 * Daten". Signed out: the same head as a question with the ways in (`Guest`), and the doors a device has without an account.
 * The head stands on the stage (`Stage`), which takes the tab title's place: the name is the title.
 */
export function Account() {
  useTabUse('tabAccount');
  // Read again when a page pushed from here closes: what it changed on the device (appearance, home) shows in the doors.
  useIsFocused();
  const { scrollY, onScroll } = useTitleScroll();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useMe();
  const mine = useQuery(api.manage.myOrganizers, isAuthenticated ? {} : 'skip');
  const ways = useQuery(api.users.signIns, isAuthenticated ? {} : 'skip');
  const crew = useQuery(api.crew.list, isAuthenticated ? {} : 'skip');
  const revier = useRevier();
  const reach = useReach(revier);
  const push = usePushSettings(me);
  const { age } = useAge();
  const { home } = useHomeStop();
  const termsDue = useTermsDue();
  const askHome = useTip('askHome') && !home;
  const [now] = useState(Date.now);
  const name = firstName(me?.name);

  // The doors. Each says its state in one line; the line of a state that still loads keeps its room.
  // In two steps: the compiler skips a component with a `?.` in front of an `||`.
  const youFacts = [age === undefined ? null : t('konto.youAge', { age }), home?.name].filter(Boolean).join(' · ');
  const you = youFacts || t('konto.youHint');
  const doors = (
    <Block title={t('konto.youBlock')}>
      <Section tiles>
        <ListRow icon="person" light={age === undefined || !home ? 'act' : undefined} title={t('konto.you')} subtitle={you} href={'/for-you' as Href} />
        {/* The web has no push, only the mails. A phone that blocks them is the one state worth a mark on this page. */}
        {native ? (
          <ListRow icon="bell" light={me && push.off ? 'act' : undefined} title={t('konto.push')} subtitle={pushState(push, me === null)} href={'/notifications' as Href} />
        ) : me ? (
          <ListRow icon="mail" title={t('konto.mails')} subtitle={t('konto.mailsHint')} href={'/notifications' as Href} />
        ) : null}
        {me ? <ListRow icon="idCard" title={t('konto.data')} subtitle={signInSummary(ways) ?? ' '} href={'/account-data' as Href} /> : null}
      </Section>
    </Block>
  );
  // Rating and feedback stay apart: the feedback row is never a step on the way to the store (no review gating).
  const venue = !!mine && (mine.isAdmin || mine.organizers.length > 0);
  // Admins and Place teams: the queue and "Als Gast ansehen" (src/screens/here).
  const here = useHereRows();
  const us = (
    <Block title={t('konto.usBlock')}>
      <Section tiles>
        <ListRow icon="phone" title={t('konto.app')} subtitle={appState()} href={'/app-settings' as Href} />
        {rateUrl ? (
          <ListRow
            icon="rate"
            title={t('account.rate')}
            subtitle={t('account.rateHint')}
            accessory="external"
            href={rateUrl as Href}
            // Native opens the link from `onPress` (Touchable), which counts it first; the web follows `href` by itself.
            onPress={() => {
              trackUse('rateRow');
              void Linking.openURL(rateUrl).catch(() => {});
            }}
          />
        ) : null}
        <ListRow icon="help" title={t('site.help.nav')} subtitle={t('site.help.accountHint')} href={'/help' as Href} />
        <ListRow icon="feedback" title={t('account.feedback')} subtitle={t('account.feedbackHint')} href={'/feedback' as Href} />
        <ListRow icon="terms" title={t('settings.legal')} href={'/legal' as Href} />
        {/* The venue pages bring their own sign-in (src/screens/manage/layout.tsx). Venue people have their door at the top. */}
        {venue ? null : <ListRow icon="store" title={t('manage.shell.accountJoin')} subtitle={t('manage.shell.accountJoinHint')} href={'/manage/join' as Href} />}
      </Section>
    </Block>
  );
  const lit = Math.min(reach.here, WINDOWS);
  const foot = (
    <SignOff
      lit={lit}
      line={
        !reach.total || !me
          ? undefined
          : reach.here === 0
            ? t('konto.revier.reachNone', { total: reach.total })
            : reach.here >= reach.total
              ? t('konto.revier.reachAll', { total: reach.total })
              : t('konto.revier.reach', { count: reach.here, total: reach.total })
      }
    />
  );

  // Everything the top of the page needs is asked for at once, so nothing arrives late and pushes the rest down.
  const loading = isLoading || (isAuthenticated && (!me || !mine));
  return (
    <TitledScreen scrollY={scrollY} bleed>
      {(inset) => (
        <Animated.ScrollView
          onScroll={onScroll}
          // Android: no overscroll stretch, which would pull the content away from the title drawn over it.
          overScrollMode="never"
          scrollEventThrottle={16}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ ...pageContent, paddingTop: 0 }}>
          {/* Skeleton, your page or the sign-in card: each fades into the next (signing in or out too). */}
          <Swap id={loading ? 'loading' : me ? 'in' : 'out'} style={{ gap: pageContent.gap }}>
            {loading ? (
              <View style={{ gap: pageContent.gap, paddingTop: inset.scrollTop }}>
                {/* The stage (face, name, since when), then two groups of doors. */}
                <View style={{ alignItems: 'center', gap: space.sm }}>
                  <Skeleton width={avatar.size.xl} height={avatar.size.xl} round />
                  <Skeleton line="display" width="56%" row={1} />
                  <Skeleton line="subhead" width="38%" row={2} />
                </View>
                <SkeletonRows rows={4} title="editorial" />
                <SkeletonRows title="editorial" />
              </View>
            ) : me ? (
              <>
                <StaggerIn index={0}>
                  <Stage inset={inset}>
                    <Me name={name} created={me._creationTime} interests={interestsOf(me)} now={now} />
                  </Stage>
                </StaggerIn>
                {/* What needs you or is your work comes first under the stage: changed terms someone closed without
                    agreeing (docs/tech/LEGAL.md), and a venue person's way into "Mein Place". */}
                {termsDue || venue ? (
                  <Section tiles>
                    {termsDue ? <ListRow key="terms" icon="terms" light="act" title={t('privacy.terms.row')} subtitle={t('privacy.terms.rowHint')} href={'/terms-update' as Href} /> : null}
                    {venue ? (
                      <ListRow
                        key="place"
                        icon="store"
                        title={t('manage.shell.title')}
                        subtitle={mine!.organizers.length ? t('konto.placeHint', { name: mine!.organizers[0].name, count: mine!.organizers.length }) : t('konto.placeAdmin')}
                        href={'/manage' as Href}
                      />
                    ) : null}
                    {venue ? here : null}
                  </Section>
                ) : null}
                {askHome ? (
                  <Appear>
                    <AskHome />
                  </Appear>
                ) : null}
                <StaggerIn index={1}>{doors}</StaggerIn>
                <StaggerIn index={2}>
                  <RevierBlock revier={revier ?? undefined} crew={crew?.members.map((m) => m.name)} now={now} />
                </StaggerIn>
                {us}
                {foot}
              </>
            ) : (
              // Signed out: the open question and the ways in, then what this phone has without an account.
              <>
                <StaggerIn index={0}>
                  <Stage inset={inset}>
                    <Guest />
                  </Stage>
                </StaggerIn>
                <StaggerIn index={1}>{doors}</StaggerIn>
                {us}
                {foot}
              </>
            )}
          </Swap>
        </Animated.ScrollView>
      )}
    </TitledScreen>
  );
}
