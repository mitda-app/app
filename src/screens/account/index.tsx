import { useConvexAuth, useQuery } from 'convex/react';
import * as Application from 'expo-application';
import * as Linking from 'expo-linking';
import { useIsFocused, useNavigation, usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { AvatarStack } from '@/components/avatar-stack';
import { IconButton } from '@/components/icon-button';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { TitledScreen, useTitleScroll, type TitleInset } from '@/components/screen-title';
import { ProviderButtons } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { WavingHand } from '@/components/waving-hand';
import { avatar, colors, control, markSize, radius, space, useBrand, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useHomeStop } from '@/hooks/use-home';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { usePushSettings } from '@/hooks/use-push-settings';
import { useTabUse } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { languageName } from '@/screens/account/edit';
import { appearanceName } from '@/screens/account/mine';
import { RevierBlock, useReach, useRevier } from '@/screens/account/revier';
import { SignOff, WINDOWS } from '@/screens/account/sign-off';
import { signInSummary } from '@/screens/account/sign-ins';
import { InterestStrip } from '@/screens/account/stickers';
import { useTermsDue } from '@/screens/legal/sheets';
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

const DAY_MS = 86_400_000;
/** "Seit November dabei": the month the account was made in, with its year once that is not this one. */
function since(created: number, now: number) {
  if (now - created < DAY_MS) return t('konto.sinceToday');
  const made = new Date(created);
  const month = monthNames[made.getMonth()];
  return t('konto.since', { month: made.getFullYear() === new Date(now).getFullYear() ? month : `${month} ${made.getFullYear()}` });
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
export function Me({ name, created, interests, now }: { name?: string; created: number; interests: ReturnType<typeof interestsOf>; now: number }) {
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
const GAINS = [
  ['calendar', 'konto.guestKeep'],
  ['bell', 'konto.guestHear'],
  ['deal', 'konto.guestDeals'],
] as const;
function Guest() {
  const router = useRouter();
  const pathname = usePathname();
  const p = usePoster();
  // Read after mount: the server's page knows no device.
  const [token, setToken] = useState<string>();
  useEffect(() => setToken(invitedBy()), []);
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
      {/* Lighter than the rows below and the buttons: these are reasons, nothing to press. */}
      <View style={{ gap: space.sm }}>
        {GAINS.map(([icon, text]) => (
          <View key={icon} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name={icon} color={p.fg} />
            <ThemedText variant="subhead" style={{ flex: 1, color: p.muted }}>
              {t(text)}
            </ThemedText>
          </View>
        ))}
      </View>
      <ProviderButtons
        more={
          // The third way in: the whole sentence is the target, the underlined words say where it goes.
          <Touchable accessibilityRole="button" onPress={mail} style={{ minHeight: control.md, alignItems: 'center', justifyContent: 'center' }}>
            <ThemedText variant="subhead" style={{ color: p.muted, textAlign: 'center' }}>
              {t('konto.guestMailPre')}
              {/* Full strength: grey on the poster reads as switched off (as on the welcome poster). */}
              <ThemedText variant="label" style={{ color: p.fg, textDecorationLine: 'underline' }}>
                {t('konto.guestMail')}
              </ThemedText>
              {t('konto.guestMailPost')}
            </ThemedText>
          </Touchable>
        }
      />
    </>
  );
}

/**
 * The one question at a time (today: where home is), on the brand's soft container. It goes when it is answered or
 * closed, and "Hinweise wieder zeigen" brings a closed one back. Never a row that says "Nicht angegeben".
 */
export function AskHome() {
  const brand = useBrand();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: brand.accentContainer, paddingRight: space.xs }}>
      <Touchable href={'/home' as Href} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
        <Icon name="home" size="button" color={brand.onAccentContainer} />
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
 * Konto (mock-up docs/design/mockups/konto-rework.html): who you are and where you have been, then four doors with
 * their state (Für dich, Mitteilungen, App, Konto & Daten), then us (rate, feedback, legal, the door for venues), and at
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
  const you = [age === undefined ? null : t('konto.youAge', { age }), home?.name].filter(Boolean).join(' · ') || t('konto.youHint');
  const pushOn = push.kinds.filter((k) => push.on(k)).length;
  const pushLine = me === null ? t('konto.pushGuest') : push.loading ? ' ' : push.off ? t('konto.pushOff') : pushOn === push.kinds.length ? t('konto.pushAll') : pushOn === 0 ? t('konto.pushNone') : t('konto.pushSome', { on: pushOn, all: push.kinds.length });
  const doors = (
    <Section>
      <ListRow icon="person" title={t('konto.you')} subtitle={you} href={'/for-you' as Href} />
      {/* Push only: the web has none. A phone that blocks them is the one state worth a mark on this page. */}
      {native ? (
        <ListRow icon="bell" title={t('konto.push')} subtitle={pushLine} trailing={me && push.off ? <Icon name="warning" color={colors.destructive} /> : null} href={'/notifications' as Href} />
      ) : null}
      <ListRow icon="phone" title={t('konto.app')} subtitle={(native ? [appearanceName(savedAppearance()), languageName(savedLanguage())] : [languageName(savedLanguage())]).join(' · ')} href={'/app-settings' as Href} />
      {me ? <ListRow icon="idCard" title={t('konto.data')} subtitle={signInSummary(ways) ?? ' '} href={'/account-data' as Href} /> : null}
    </Section>
  );
  // Rating and feedback stay apart: the feedback row is never a step on the way to the store (no review gating).
  const venue = !!mine && (mine.isAdmin || mine.organizers.length > 0);
  const us = (
    <Section>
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
      <ListRow icon="feedback" title={t('account.feedback')} subtitle={t('account.feedbackHint')} href={'/feedback' as Href} />
      <ListRow icon="terms" title={t('settings.legal')} href={'/legal' as Href} />
      {/* The venue pages bring their own sign-in (src/screens/manage/layout.tsx). Venue people have their door at the top. */}
      {venue ? null : <ListRow icon="store" title={t('manage.shell.accountJoin')} subtitle={t('manage.shell.accountJoinHint')} href={'/manage/join' as Href} />}
    </Section>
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
                <Skeleton height={markSize.sm + space.xxxl} />
                <Skeleton height={220} />
                <Skeleton height={220} />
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
                  <Section>
                    {termsDue ? <ListRow key="terms" icon="terms" title={t('privacy.terms.row')} subtitle={t('privacy.terms.rowHint')} href={'/terms-update' as Href} /> : null}
                    {venue ? (
                      <ListRow
                        key="place"
                        icon="store"
                        title={t('manage.shell.title')}
                        subtitle={mine!.organizers.length ? t('konto.placeHint', { name: mine!.organizers[0].name, count: mine!.organizers.length }) : t('konto.placeAdmin')}
                        href={'/manage' as Href}
                      />
                    ) : null}
                  </Section>
                ) : null}
                {askHome ? (
                  <Appear>
                    <AskHome />
                  </Appear>
                ) : null}
                <StaggerIn index={1}>
                  <RevierBlock revier={revier ?? undefined} crew={crew?.members.map((m) => m.name)} now={now} />
                </StaggerIn>
                <StaggerIn index={2}>{doors}</StaggerIn>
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
