import { useConvexAuth, useQuery } from 'convex/react';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { categoryIcons } from '@/components/media';
import { Appear, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { PosterCard } from '@/components/poster';
import { TitledScreen, useTitleScroll } from '@/components/screen-title';
import { SignIn } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { WavingHand } from '@/components/waving-hand';
import { categoryColor, categoryColors, markSize, marquee, radius, space, stickerTilt, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { hasListings, useCity } from '@/hooks/use-city';
import { useHomeStop } from '@/hooks/use-home';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { useTabUse } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import type { Category } from '@/utils/categories';
import { knownStoreUrl } from '@/utils/own-store';
import { formatBirth } from '@/utils/format';
import { trackUse } from '@/utils/funnel';
import { writeReviewUrl } from '@/utils/review';

import { useTermsDue } from '@/screens/legal/sheets';
import { signInSummary } from '@/screens/account/sign-ins';
import { CONTACT } from '@/screens/site/shell';

/**
 * The person's interest stickers in one line. If they don't fit, they drift by as an endless marquee, edge to edge of
 * the card. Reduce Motion: they wrap onto more lines instead.
 */
function InterestMarquee({ interests }: { interests: Category[] }) {
  const reduce = useReducedMotion();
  const [boxWidth, setBoxWidth] = useState(0);
  const [setWidth, setSetWidth] = useState(0);
  const moving = !reduce && boxWidth > 0 && setWidth > boxWidth - space.xl;
  const stickers = (copy: boolean) => (
    <View
      // The copy only closes the loop: hidden from screen readers.
      accessibilityElementsHidden={copy}
      importantForAccessibility={copy ? 'no-hide-descendants' : 'auto'}
      onLayout={copy ? undefined : (e) => setSetWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        flexWrap: reduce ? 'wrap' : 'nowrap',
        flexShrink: reduce ? 1 : 0,
        gap: space.sm,
        paddingRight: space.sm,
      }}>
      {interests.map((c, i) => (
        <View
          key={c}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.xs,
            paddingVertical: space.xs,
            paddingHorizontal: space.md,
            borderRadius: radius.full,
            backgroundColor: categoryColor([c]).soft,
            // The ink edge keeps it a shape on the flamingo card (every `soft` is ~1:1 against it).
            borderWidth: 2,
            borderColor: categoryColors.on,
            transform: [{ rotate: stickerTilt[i % stickerTilt.length] }],
          }}>
          <Icon name={categoryIcons[c]} size="inline" color={categoryColors.on} />
          <ThemedText variant="label" style={{ color: categoryColors.on }}>
            {t(`category.${c}`)}
          </ThemedText>
        </View>
      ))}
    </View>
  );
  return (
    <View
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
      // Bleeds to the card's edges (the card clips); vertical room for the tilted corners.
      style={{
        marginHorizontal: -space.xl,
        paddingVertical: space.xs,
        overflow: 'hidden',
      }}>
      <Animated.View
        style={[
          {
            flexDirection: 'row',
            paddingLeft: space.xl,
            paddingRight: moving ? 0 : space.xl,
          },
          moving && {
            animationName: {
              from: { transform: [{ translateX: 0 }] },
              to: { transform: [{ translateX: -setWidth }] },
            },
            animationDuration: (setWidth / marquee.speed) * 1000,
            animationIterationCount: 'infinite',
            animationTimingFunction: 'linear',
          },
        ]}>
        {stickers(false)}
        {moving ? stickers(true) : null}
      </Animated.View>
    </View>
  );
}

const platform = process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android' ? process.env.EXPO_OS : undefined;
// The store's review page: only in the app (docs/tech/REVIEWS.md). A build made without the store links still knows
// Play by its package id; the App Store's link needs a number it doesn't have, so there the row waits for the link.
const rateUrl = platform && writeReviewUrl(platform, knownStoreUrl(platform, Application.applicationId));
// Native opens the link from `onPress` (Touchable), which counts it first; the web follows `href` by itself.
const opener = (url: string, step: 'rateRow' | 'feedback') => () => {
  trackUse(step);
  void Linking.openURL(url).catch(() => {});
};

/** A row's value at its end, one line, as in the system's settings: every row of a group then has the same height. */
const value = (text?: string) =>
  text ? (
    <ThemedText tone="secondaryLabel" numberOfLines={1} style={{ flexShrink: 1, maxWidth: '50%' }}>
      {text}
    </ThemedText>
  ) : null;

/**
 * Account tab: who you are, settings and "Mein Place". Signed out: the sign-in poster card. Signed in: your poster card
 * (name, interests), then native grouped rows: profile and settings, sign-out, the venue door; deletion (App Store /
 * GDPR) stays quiet at the bottom and explains itself in its confirmation sheet. What you are in on (saved things,
 * crew, followed places, deal codes) lives on the Pläne tab; one row points there and lights them up.
 */
export function Account() {
  useTabUse('tabAccount');
  const { scrollY, onScroll } = useTitleScroll();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useMe();
  const name = firstName(me?.name);
  const poster = usePoster();
  const mine = useQuery(api.manage.myOrganizers, isAuthenticated ? {} : 'skip');
  // How this account is signed in: with several addresses, the row tells which account holds your crew and codes.
  const ways = useQuery(api.users.signIns, isAuthenticated ? {} : 'skip');
  const router = useRouter();
  const interests = me ? interestsOf(me) : [];
  const { birth } = useAge();
  // Changing and removing both happen in the age sheet. The row is here for guests too: the answer lives on the device.
  const ageRow = <ListRow icon="calendar" title={t('account.age')} trailing={value(birth ? formatBirth(birth) : t('account.ageUnset'))} href={'/age' as Href} />;
  // The way home's start (TRANSIT.md): set from any "Wie komm ich heim?", changed here. On the device, like age.
  const { home } = useHomeStop();
  const homeRow = <ListRow icon="home" title={t('account.home')} trailing={value(home?.name ?? t('account.ageUnset'))} href={'/home' as Href} />;
  // Device settings and the legal pages work signed out too.
  const settingsRow = <ListRow icon="settings" title={t('account.settings')} href={'/settings' as Href} />;
  // Changed Nutzungsbedingungen someone closed without agreeing (docs/tech/LEGAL.md): the way back to them.
  const termsDue = useTermsDue();
  const feedbackUrl = `mailto:${CONTACT}?subject=${encodeURIComponent(t('account.feedbackSubject', { version: Constants.expoConfig?.version ?? '', platform: process.env.EXPO_OS ?? '' }))}`;
  // Rating and feedback stay apart: the feedback row is never a step on the way to the store (no review gating).
  const usRows = (
    <Section>
      {rateUrl ? <ListRow icon="rate" title={t('account.rate')} subtitle={t('account.rateHint')} accessory="external" href={rateUrl as Href} onPress={opener(rateUrl, 'rateRow')} /> : null}
      <ListRow icon="feedback" title={t('account.feedback')} subtitle={t('account.feedbackHint')} accessory="external" href={feedbackUrl as Href} onPress={opener(feedbackUrl, 'feedback')} />
    </Section>
  );
  const joinRow = <ListRow icon="store" title={t('manage.shell.accountJoin')} subtitle={t('manage.shell.accountJoinHint')} href={'/manage/join' as Href} />;
  // Only once there is a second region to switch to: with Chemnitz alone the row isn't there. Lives on the device, like age.
  const { slug, city, cities } = useCity();
  // Counted like the region sheet lists them (`RegionSheet`): ones with listings, and the current one.
  const regionRow =
    (cities ?? []).filter((c) => c.slug === slug || hasListings(c)).length >= 2 ? <ListRow icon="location" title={t('account.region')} trailing={value(city?.name)} href={'/region' as Href} /> : null;

  return (
    <TitledScreen title={t('account.hero')} scrollY={scrollY}>
      {(inset) => (
        <Animated.ScrollView
          onScroll={onScroll}
          // Android: no overscroll stretch, which would pull the content away from the title drawn over it.
          overScrollMode="never"
          scrollEventThrottle={16}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            ...pageContent,
            paddingTop: inset.scrollTop,
          }}>
          {/* Skeleton, your card or the sign-in card: each fades into the next (signing in or out too). */}
          <Swap id={isLoading || (isAuthenticated && !me) ? 'loading' : isAuthenticated && me ? 'in' : 'out'} style={{ gap: pageContent.gap }}>
            {isLoading || (isAuthenticated && !me) ? (
              <View style={{ gap: space.lg }}>
                <Skeleton height={220} />
                <Skeleton height={160} />
              </View>
            ) : isAuthenticated && me ? (
              <>
                {/* Who you are to mitda: the poster card with your name and your stickers. */}
                <StaggerIn index={0}>
                  <PosterCard>
                    <WavingHand size={markSize.lg} wave={1} />
                    {/* Renamed or re-picked in their sheets while the card shows above them: both cross-fade in place. */}
                    <Swap id={name ?? ''}>
                      <ThemedText variant="display" accessibilityRole="header" aria-level={2} style={{ color: poster.fg }}>
                        {name ? t('setup.isIn', { name }) : t('setup.youAreIn')}
                      </ThemedText>
                    </Swap>
                    <Swap id={interests.join()}>
                      {interests.length > 0 ? <InterestMarquee interests={interests} /> : <ThemedText style={{ color: poster.muted }}>{t('account.interestsEmpty')}</ThemedText>}
                    </Swap>
                  </PosterCard>
                </StaggerIn>

                <StaggerIn index={1}>
                  <Section>
                    <ListRow icon="account" title={t('account.name')} trailing={value(me.name)} href={'/profile-name' as Href} />
                    <ListRow
                      icon="catActivity"
                      title={t('account.interests')}
                      trailing={value(
                        me.allInterests
                          ? t('setup.everything')
                          : interests.length > 0
                            ? t('account.interestsCount', {
                                count: interests.length,
                              })
                            : t('account.interestsNone'),
                      )}
                      href={'/profile-interests' as Href}
                    />
                    {ageRow}
                    {homeRow}
                    {regionRow}
                    <ListRow icon="idCard" title={t('signIns.row')} trailing={value(signInSummary(ways))} href={'/sign-in-methods' as Href} />
                  </Section>
                </StaggerIn>

                {/* Crew, Gemerkt, Folge ich and the deal codes moved to Pläne (Pläne v2): one door for those who still look here. */}
                <Section>
                  <ListRow icon="crew" accessibilityRole="link" title={t('account.movedTitle')} subtitle={t('account.movedHint')} href={'/plans?focus=people' as Href} onPress={() => router.navigate('/plans?focus=people' as Href)} />
                </Section>

                {usRows}

                <Section>
                  {termsDue ? <ListRow icon="terms" title={t('privacy.terms.row')} subtitle={t('privacy.terms.rowHint')} href={'/terms-update' as Href} /> : null}
                  {settingsRow}
                  <ListRow icon="file" title={t('privacy.data.row')} subtitle={t('privacy.data.rowHint')} href={'/my-data' as Href} />
                  <ListRow icon="signOut" title={t('account.signOut')} href={'/sign-out' as Href} />
                </Section>
                {/* Comes a moment after the rest: it fades in and the button below slides down. */}
                {mine ? (
                  <Appear>
                    <Section>
                      {mine.isAdmin || mine.organizers.length > 0 ? (
                        <ListRow icon="store" title={t('manage.shell.title')} href={'/manage' as Href} />
                      ) : (
                        joinRow
                      )}
                    </Section>
                  </Appear>
                ) : null}
                <Appear>
                  <Button variant="plain" tone="destructive" icon="trash" label={t('account.delete')} onPress={() => router.push('/delete-account' as Href)} />
                </Appear>
              </>
            ) : (
              // Signed out: the brand poster as a card, sign-in one tap away (BRAND.md "Full-screen brand moments").
              <>
                <StaggerIn index={0}>
                  <PosterCard>
                    <WavingHand size={markSize.xl} wave={1} />
                    <ThemedText variant="display" accessibilityRole="header" aria-level={2} style={{ color: poster.fg }}>
                      {t('welcome.title')}
                    </ThemedText>
                    <ThemedText style={{ color: poster.muted }}>{t('account.intro')}</ThemedText>
                    <SignIn />
                  </PosterCard>
                </StaggerIn>
                <StaggerIn index={1}>
                  <Section>
                    {ageRow}
                    {homeRow}
                    {regionRow}
                  </Section>
                </StaggerIn>
                {/* The venue pages bring their own sign-in (src/screens/manage/layout.tsx). */}
                {usRows}
                <Section>
                  {settingsRow}
                  {joinRow}
                </Section>
              </>
            )}
          </Swap>
        </Animated.ScrollView>
      )}
    </TitledScreen>
  );
}
