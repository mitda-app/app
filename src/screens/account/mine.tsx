import { useMutation, useQuery } from 'convex/react';
import * as Application from 'expo-application';
import * as Linking from 'expo-linking';
import { Redirect, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Block, Card } from '@/components/card';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { Page } from '@/components/page';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { hasListings, useCity } from '@/hooks/use-city';
import { useHomeStop } from '@/hooks/use-home';
import { useInterests } from '@/hooks/use-interests';
import { interestsOf, useMe } from '@/hooks/use-me';
import { useGate } from '@/hooks/use-nudge';
import { usePushSettings } from '@/hooks/use-push-settings';
import { t } from '@/i18n';
import { languageName } from '@/screens/account/language';
import { SignInWays } from '@/screens/account/sign-ins';
import { InterestWall } from '@/screens/account/stickers';
import { CrewVisibleSwitch, Following } from '@/screens/crew';
import { LessList } from '@/screens/feed/why-sheet';
import { MyLists } from '@/screens/list';
import { CONTACT } from '@/screens/site/shell';
import { countingOn, saveCounting } from '@/utils/counting';
import { formatBirth } from '@/utils/format';
import { haptic, setHapticsEnabled } from '@/utils/haptics';
import { hapticsOn, saveAppearance, savedAppearance, savedLanguage, saveHaptics, type Appearance } from '@/utils/prefs';
import { resetTips } from '@/utils/tips';

export const FollowingScreen = () => (
  <Page title={t('social.crew.following')}>
    <Following />
  </Page>
);

export const SavedScreen = () => (
  <Page title={t('social.lists.mine')}>
    <MyLists />
  </Page>
);

const native = process.env.EXPO_OS !== 'web';

/** A row's value at its end, one line, as in the system's settings: every row of a group then has the same height. */
const rowValue = (text?: string) =>
  text ? (
    <ThemedText tone="secondaryLabel" numberOfLines={1} style={{ flexShrink: 1, maxWidth: '50%' }}>
      {text}
    </ThemedText>
  ) : null;

export const appearanceName = (appearance: Appearance) => t(`settings.${appearance}`);

/** The phone's notification settings for mitda: on Android its own page (app info is two taps further), else the app's settings. */
const openNotificationSettings = () =>
  process.env.EXPO_OS === 'android'
    ? Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [{ key: 'android.provider.extra.APP_PACKAGE', value: Application.applicationId ?? '' }]).catch(() => Linking.openSettings())
    : Linking.openSettings();

const PUSH_ICON = { drop: 'drop', plans: 'plans', places: 'place', morning: 'morning', news: 'bell', tips: 'store' } as const;

/**
 * Konto → "Für dich" (/for-you): everything that decides what the person is shown. Their interests and what they
 * turned down (an account's), then age, home and region (the device's, so guests have them too), then what the crew
 * sees of them.
 */
export function ForYouScreen() {
  const me = useMe();
  const crew = useQuery(api.crew.list, me ? {} : 'skip');
  const { birth } = useAge();
  const { home } = useHomeStop();
  const { slug, city, cities } = useCity();
  // Only once there is a second region to switch to. Counted like the region sheet lists them (`RegionSheet`).
  const regions = (cities ?? []).filter((c) => c.slug === slug || hasListings(c)).length;
  const guest = useInterests().picked;
  return (
    <Page title={t('konto.you')} subtitle={me ? t('konto.youNote') : undefined}>
      {/* What is there on opening is simply there; only what loads a moment later fades in. */}
      <LayoutAnimationConfig skipEntering>
        {/* A guest's picks live on this phone; the interest poster changes them (it never opens by itself). */}
        {me ? <InterestWall interests={interestsOf(me)} /> : me === null ? <InterestWall interests={guest} href={'/start' as Href} /> : null}
        {/* "Weniger davon": what they turned down on a pick, each to take back. Nothing without any. */}
        {me ? <LessList /> : null}
        <Section tiles footer={t('konto.homeNote')}>
          {/* Changing and removing both happen in the sheets. */}
          <ListRow icon="calendar" title={t('account.age')} trailing={rowValue(birth ? formatBirth(birth) : t('account.ageUnset'))} href={'/age' as Href} />
          <ListRow icon="home" title={t('account.home')} trailing={rowValue(home?.name ?? t('account.ageUnset'))} href={'/home' as Href} />
          {regions >= 2 ? <ListRow icon="where" title={t('account.region')} trailing={rowValue(city?.name)} href={'/region' as Href} /> : null}
        </Section>
        {crew ? (
          <Appear>
            <Section tiles>
              <CrewVisibleSwitch visible={crew.visible} />
            </Section>
          </Appear>
        ) : null}
      </LayoutAnimationConfig>
    </Page>
  );
}

/**
 * Konto → "Mitteilungen" (/notifications): the kinds of push, then the mails that can be switched off. When the
 * phone doesn't allow notifications, the reason and the way out lead as one box with one button, and the switches keep
 * their state but can't be moved. The web has no push: there the page is "Mails" with their switches alone.
 */
export function NotificationsScreen() {
  const me = useMe();
  const gate = useGate();
  const toast = useToast();
  const push = usePushSettings(me);
  // Tips go to a Place's owners and managers: nobody else has their switch.
  const runs = useQuery(api.manage.myOrganizers, me ? {} : 'skip')?.organizers.some((o) => o.role !== 'staff');
  // The browser has no pushes, only the mails.
  if (!native && me === null) return <Redirect href={'/account' as Href} />;
  return (
    <Page title={t(native ? 'konto.push' : 'konto.mails')}>
      <LayoutAnimationConfig skipEntering>
        {native && push.off ? (
          <Appear>
            <Card style={{ flexDirection: 'row' }}>
              <Icon name="warning" size="button" color={colors.destructive} />
              <View style={{ flex: 1, gap: space.md, alignItems: 'flex-start' }}>
                <View style={{ gap: space.xxs }}>
                  <ThemedText variant="headline">{t('konto.pushOffTitle')}</ThemedText>
                  <ThemedText tone="secondaryLabel">{t('konto.pushOffBody')}</ThemedText>
                </View>
                <Button variant="tonal" icon="external" label={t('konto.pushAllow')} onPress={openNotificationSettings} />
              </View>
            </Card>
          </Appear>
        ) : null}
        {native ? (
          <Section tiles>
            {push.kinds.filter((kind) => kind !== 'tips' || runs).map((kind) =>
              // Pushes go to accounts: guests get the sign-in sheet instead of a switch that can't be saved.
              me === null ? (
                <ListRow key={kind} icon={PUSH_ICON[kind]} title={t(`notifications.${kind}.label`)} subtitle={t(`notifications.${kind}.hint`)} onPress={() => gate('push')} />
              ) : (
                <SwitchRow
                  key={kind}
                  icon={PUSH_ICON[kind]}
                  label={t(`notifications.${kind}.label`)}
                  hint={t(`notifications.${kind}.hint`)}
                  value={push.on(kind)}
                  disabled={push.off || push.loading}
                  onValueChange={(on) => push.set(kind, on).catch(() => toast.show(t('common.error')))}
                />
              ),
            )}
          </Section>
        ) : null}
        {me ? <MailSwitches off={me.mailOff} /> : null}
        {!native || push.off ? null : (
          <Section tiles>
            <ListRow icon="bell" title={t('settings.systemNotifications')} subtitle={t('settings.systemNotificationsHint')} accessory="external" onPress={openNotificationSettings} />
          </Section>
        )}
      </LayoutAnimationConfig>
    </Page>
  );
}

/** The mails that can be switched off (convex/lib/mailOff.ts): the same switches the link in each of them turns. */
function MailSwitches({ off }: { off?: readonly string[] }) {
  const update = useMutation(api.users.updateProfile);
  const toast = useToast();
  const places = useQuery(api.manage.myOrganizers, {});
  const kinds = [{ kind: 'push', icon: 'plans' }, ...(places?.organizers.length ? [{ kind: 'notice', icon: 'store' } as const] : [])] as const;
  return (
    <Block title={t('notifications.mail.title')}>
      <Section tiles>
        {kinds.map(({ kind, icon }) => (
          <SwitchRow
            key={kind}
            icon={icon}
            label={t(`notifications.mail.${kind}.label`)}
            hint={t(`notifications.mail.${kind}.hint`)}
            value={!off?.includes(kind)}
            onValueChange={(on) => update({ mail: { kind, on } }).catch(() => toast.show(t('common.error')))}
          />
        ))}
      </Section>
    </Block>
  );
}

/**
 * Konto → "App" (/app-settings): what this phone shows and does, kept on the device, so guests have it too: appearance,
 * language (its sheet asks before the restart), haptics, the hints, and the objection to being counted (Art. 21 GDPR,
 * docs/tech/NUMBERS.md).
 */
export function AppScreen() {
  const toast = useToast();
  const [appearance, setAppearance] = useState(savedAppearance);
  const [haptics, setHaptics] = useState(hapticsOn);
  const [counting, setCounting] = useState(countingOn);
  return (
    <Page title={t('konto.app')}>
      {native ? (
        <Block title={t('settings.appearance')}>
        <Section bare>
          <Segmented<Appearance>
            options={[
              { value: 'system', label: t('settings.system') },
              { value: 'light', label: t('settings.light') },
              { value: 'dark', label: t('settings.dark') },
            ]}
            value={appearance}
            onChange={(next) => {
              setAppearance(next);
              saveAppearance(next);
            }}
          />
        </Section>
        </Block>
      ) : null}
      <Section tiles>
        <ListRow icon="language" title={t('settings.language')} trailing={rowValue(languageName(savedLanguage()))} href={'/language' as Href} />
        {native ? (
          <SwitchRow
            icon="haptics"
            label={t('settings.haptics')}
            hint={t('settings.hapticsHint')}
            value={haptics}
            onValueChange={(on) => {
              setHaptics(on);
              saveHaptics(on);
              setHapticsEnabled(on);
            }}
          />
        ) : null}
        {/* Web too: the welcome card is there as well. */}
        <ListRow
          icon="repeat"
          title={t('settings.tipsReset')}
          subtitle={t('settings.tipsResetHint')}
          accessory={null}
          onPress={() => {
            resetTips();
            haptic.success();
            toast.show(t('settings.tipsResetDone'));
          }}
        />
      </Section>
      <Section tiles>
        <SwitchRow
          icon="chart"
          label={t('privacy.counting.label')}
          hint={t('privacy.counting.hint')}
          value={counting}
          onValueChange={(on) => {
            setCounting(on);
            saveCounting(on);
          }}
        />
      </Section>
    </Page>
  );
}

/**
 * Konto → "Konto & Daten" (/account-data): how you get into this account and adding another way in, the account's data
 * as a file, then the two ways out, together and last: Abmelden, and Konto löschen as the page's red closing line.
 * Signed out (after "Abmelden" here, or opened by its address): back to Konto.
 */
export function AccountDataScreen() {
  const me = useMe();
  const router = useRouter();
  if (me === null) return <Redirect href={'/account' as Href} />;
  return (
    <Page title={t('konto.data')}>
      <LayoutAnimationConfig skipEntering>
        <SignInWays />
        <Section tiles>
          <ListRow icon="file" title={t('privacy.data.row')} subtitle={t('privacy.data.rowHint')} href={'/my-data' as Href} />
        </Section>
        <Section tiles>
          <ListRow icon="signOut" title={t('account.signOut')} href={'/sign-out' as Href} />
        </Section>
        <Button variant="plain" tone="destructive" icon="trash" label={t('account.delete')} onPress={() => router.push('/delete-account' as Href)} />
      </LayoutAnimationConfig>
    </Page>
  );
}

/** Konto → "Rechtliches & Kontakt" (/legal): the legal pages and the address to reach us. */
export function LegalScreen() {
  return (
    <Page title={t('settings.legal')}>
      <Section tiles>
        <ListRow icon="idCard" title={t('settings.imprint')} href={'/legal/imprint' as Href} />
        <ListRow icon="shield" title={t('settings.privacy')} href={'/legal/privacy' as Href} />
        <ListRow icon="terms" title={t('settings.terms')} href={'/legal/terms' as Href} />
        <ListRow icon="partnerTerms" title={t('settings.partners')} href={'/legal/partners' as Href} />
        <ListRow icon="ai" title={t('settings.ai')} href={'/legal/ai' as Href} />
        <ListRow icon="thanks" title={t('settings.credits')} href={'/legal/credits' as Href} />
        <ListRow icon="mail" title={t('settings.contact')} subtitle={CONTACT} accessory="external" href={`mailto:${CONTACT}`} />
      </Section>
    </Page>
  );
}
