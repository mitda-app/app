import { useAuthActions } from '@convex-dev/auth/react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import * as Notifications from 'expo-notifications';
import { Alert, ScrollView, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Icon } from '@/components/icon';
import { categoryIcons } from '@/components/media';
import { PosterCard } from '@/components/poster';
import { ScreenTitle, useTitleInset } from '@/components/screen-title';
import { SignIn } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WavingHand } from '@/components/waving-hand';
import { marquee, MaxContentWidth, radius, space, stickerTilt, tabBarInset, type, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { t } from '@/i18n';
import type { Category } from '@/screens/feed/filters';
import { formatBirth, formatShort } from '@/utils/format';
import { forgetPushToken, syncPushToken } from '@/utils/push';

// The account tab is not a history: the newest few are enough to reopen tonight's.
const REDEMPTIONS_SHOWN = 5;

function confirmDelete(onConfirm: () => void) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(t('account.deleteConfirm'))) onConfirm();
    return;
  }
  Alert.alert(t('account.delete'), t('account.deleteConfirm'), [
    { text: t('account.cancel'), style: 'cancel' },
    { text: t('account.delete'), style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * The person's interest stickers in one line. If they don't fit, they drift by as an endless marquee, edge to edge of
 * the card. Reduce Motion: they wrap onto more lines instead.
 */
function InterestMarquee({ interests }: { interests: Category[] }) {
  const poster = usePoster();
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
      style={{ flexDirection: 'row', flexWrap: reduce ? 'wrap' : 'nowrap', flexShrink: reduce ? 1 : 0, gap: space.sm, paddingRight: space.sm }}>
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
            backgroundColor: poster.card,
            transform: [{ rotate: stickerTilt[i % stickerTilt.length] }],
          }}>
          <Icon name={categoryIcons[c]} size="inline" color={poster.fg} />
          <Text style={[type.label, { color: poster.fg }]}>{t(`category.${c}`)}</Text>
        </View>
      ))}
    </View>
  );
  return (
    <View
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
      // Bleeds to the card's edges (the card clips); vertical room for the tilted corners.
      style={{ marginHorizontal: -space.xl, paddingVertical: space.xs, overflow: 'hidden' }}>
      <Animated.View
        style={[
          { flexDirection: 'row', paddingLeft: space.xl, paddingRight: moving ? 0 : space.xl },
          moving && {
            animationName: { from: { transform: [{ translateX: 0 }] }, to: { transform: [{ translateX: -setWidth }] } },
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

/**
 * Account tab. Signed out: the sign-in poster card. Signed in: your poster card (name, interests), then native grouped
 * rows for profile, the Drop, the venue dashboard and sign-out; deletion (App Store / GDPR) stays quiet at the bottom.
 */
export function Account() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useMe();
  const name = firstName(me?.name);
  const poster = usePoster();
  const mine = useQuery(api.manage.myOrganizers, isAuthenticated ? {} : 'skip');
  const redemptions = useQuery(api.redemptions.mine, isAuthenticated ? {} : 'skip');
  const router = useRouter();
  const { signOut } = useAuthActions();
  const deleteAccount = useMutation(api.users.deleteAccount);
  const update = useMutation(api.users.updateProfile);
  const [busy, setBusy] = useState(false);
  const [dropDenied, setDropDenied] = useState(false);
  const interests = me ? interestsOf(me) : [];
  // Turning the Drop on needs the phone's permission; a refusal leaves it off and says where to change that.
  const setDrop = async (on: boolean) => {
    const granted = !on || process.env.EXPO_OS === 'web' || (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
    setDropDenied(!granted);
    if (on && granted) syncPushToken();
    await update({ dropOptIn: on && granted }).catch(() => {});
  };
  const paddingTop = useTitleInset();
  const { birth } = useAge();
  // Changing and removing both happen in the age sheet. The row is here for guests too: the answer lives on the device.
  const ageRow = (
    <ListRow
      icon="calendar"
      title={t('account.age')}
      subtitle={birth ? formatBirth(birth) : t('account.ageUnset')}
      onPress={() => router.push('/age' as Href)}
    />
  );

  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingTop, paddingBottom: space.lg + tabBarInset, gap: space.lg, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        <ScreenTitle>{t('account.hero')}</ScreenTitle>
        {isLoading || (isAuthenticated && !me) ? (
          <View style={{ gap: space.lg }}>
            <Skeleton height={220} />
            <Skeleton height={160} />
          </View>
        ) : isAuthenticated && me ? (
          <>
            {/* Who you are to mitda: the poster card with your name and your stickers. */}
            <PosterCard>
              <WavingHand size={72} wave={1} />
              <ThemedText variant="display" accessibilityRole="header" style={{ color: poster.fg }}>
                {name ? t('setup.isIn', { name }) : t('setup.youAreIn')}
              </ThemedText>
              {interests.length > 0 ? (
                <InterestMarquee interests={interests} />
              ) : (
                <ThemedText style={{ color: poster.muted }}>{t('account.interestsEmpty')}</ThemedText>
              )}
            </PosterCard>

            <Section footer={dropDenied ? t('account.dropDenied') : undefined}>
              <ListRow icon="account" title={t('account.name')} subtitle={me.name} onPress={() => router.push('/profile-name' as Href)} />
              <ListRow
                icon="catActivity"
                title={t('account.interests')}
                subtitle={
                  me.allInterests
                    ? t('setup.everything')
                    : interests.length > 0
                      ? t('account.interestsCount', { count: interests.length })
                      : t('account.interestsNone')
                }
                onPress={() => router.push('/profile-interests' as Href)}
              />
              {ageRow}
              <SwitchRow label={t('account.drop')} hint={t('account.dropHint')} value={me.dropOptIn ?? false} onValueChange={setDrop} />
              {mine && (mine.isAdmin || mine.organizers.length > 0) ? (
                <ListRow icon="store" title={t('manage.shell.title')} onPress={() => router.push('/manage' as Href)} />
              ) : mine ? (
                <ListRow icon="store" title={t('manage.shell.accountJoin')} onPress={() => router.push('/manage/join' as Href)} />
              ) : null}
            </Section>

            {/* Each row reopens its screen: live while it counts down, a receipt after. Nothing redeemed yet: no section. */}
            {redemptions?.length ? (
              <Section title={t('redeem.mine')}>
                {redemptions.slice(0, REDEMPTIONS_SHOWN).map((r) => (
                  <ListRow
                    key={r._id}
                    icon="deal"
                    title={r.perk}
                    subtitle={[r.placeName, formatShort(r.time)].filter(Boolean).join(' · ')}
                    onPress={() => router.push(`/redeem/${r._id}` as Href)}
                  />
                ))}
              </Section>
            ) : null}

            <Section footer={t('account.deleteHint')}>
              <ListRow
                icon="signOut"
                title={t('account.signOut')}
                // The token goes first: once signed out, the server can't tell whose it was.
                onPress={async () => {
                  await forgetPushToken();
                  await signOut();
                }}
              />
            </Section>
            <Button
              variant="plain"
              tone="destructive"
              icon="trash"
              label={busy ? t('account.deleting') : t('account.delete')}
              onPress={() =>
                confirmDelete(async () => {
                  setBusy(true);
                  await forgetPushToken();
                  await deleteAccount().catch(() => {});
                  await signOut();
                  setBusy(false);
                })
              }
            />
          </>
        ) : (
          // Signed out: the brand poster as a card, sign-in one tap away (BRAND.md "Full-screen brand moments").
          <>
            <PosterCard>
              <WavingHand size={88} wave={1} />
              <ThemedText variant="display" accessibilityRole="header" style={{ color: poster.fg }}>
                {t('welcome.title')}
              </ThemedText>
              <ThemedText style={{ color: poster.muted }}>{t('account.intro')}</ThemedText>
              <SignIn />
            </PosterCard>
            <Section>{ageRow}</Section>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}
