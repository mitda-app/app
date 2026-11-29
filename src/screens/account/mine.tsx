import { useMutation, useQuery } from 'convex/react';
import { reloadAppAsync } from 'expo';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Appear } from '@/components/motion';
import { useToast } from '@/components/toast';
import { Page } from '@/components/page';
import { Segmented } from '@/components/segmented';
import { space } from '@/constants/theme';
import { useMe } from '@/hooks/use-me';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { CrewVisibleSwitch, Following } from '@/screens/crew';
import { MyLists } from '@/screens/list';
import { haptic, setHapticsEnabled } from '@/utils/haptics';
import { resetTips } from '@/utils/tips';
import { hapticsOn, saveAppearance, savedAppearance, savedLanguage, saveHaptics, saveLanguage, type Appearance, type Language } from '@/utils/prefs';
import { syncPushToken } from '@/utils/push';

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

// The sender address from docs/tech/AUTH.md; the legal pages name it too (src/screens/legal).
const CONTACT = 'hallo@mitda.de';
const native = process.env.EXPO_OS !== 'web';
const segment = { paddingHorizontal: space.lg, paddingVertical: space.md } as const;

/** The phone's notification settings for mitda: on Android its own page (app info is two taps further), else the app's settings. */
const openNotificationSettings = () =>
  process.env.EXPO_OS === 'android'
    ? Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [{ key: 'android.provider.extra.APP_PACKAGE', value: Application.applicationId ?? '' }]).catch(() => Linking.openSettings())
    : Linking.openSettings();

/**
 * Einstellungen: what this phone shows and does (appearance, language, haptics; kept on the device), what reaches you
 * (the Drop, the system's notification settings), what your crew sees, then the legal pages and a way to reach us.
 */
export function SettingsScreen() {
  const me = useMe();
  const gate = useGate();
  const toast = useToast();
  const crew = useQuery(api.crew.list, me ? {} : 'skip');
  const update = useMutation(api.users.updateProfile);
  const [dropDenied, setDropDenied] = useState(false);
  const [appearance, setAppearance] = useState(savedAppearance);
  const [haptics, setHaptics] = useState(hapticsOn);
  // Turning the Drop on needs the phone's permission; a refusal leaves it off and says where to change that.
  const setDrop = async (on: boolean) => {
    const granted = !on || !native || (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
    setDropDenied(!granted);
    if (on && granted) syncPushToken();
    await update({ dropOptIn: on && granted }).catch(() => {});
  };
  // Texts and date formats are read once at startup, so a new language means a quick restart.
  const setLanguage = (value: Language) => {
    saveLanguage(value);
    if (native) reloadAppAsync().catch(() => {});
    else window.location.reload();
  };
  const version = Constants.expoConfig?.version;

  return (
    <Page title={t('account.settings')}>
      {/* What is there on opening is simply there; only the crew switch, which loads a moment later, fades in. */}
      <LayoutAnimationConfig skipEntering>
        {native ? (
          <Section title={t('settings.appearance')}>
            <View style={segment}>
              <Segmented<Appearance>
                options={[
                  { value: 'system', label: t('settings.system') },
                  { value: 'light', label: t('settings.light') },
                  { value: 'dark', label: t('settings.dark') },
                ]}
                value={appearance}
                onChange={(value) => {
                  setAppearance(value);
                  saveAppearance(value);
                }}
              />
            </View>
          </Section>
        ) : null}

        <Section title={t('settings.language')} footer={t('settings.languageHint')}>
          <View style={segment}>
            <Segmented<Language>
              options={[
                { value: 'system', label: t('settings.system') },
                // Each language in its own name, so it can be found from the other one.
                { value: 'de', label: 'Deutsch' },
                { value: 'en', label: 'English' },
              ]}
              value={savedLanguage()}
              onChange={setLanguage}
            />
          </View>
        </Section>

        {/* Push only: the web has none, so nothing to switch there. */}
        {native ? (
          <Section title={t('settings.notifications')} footer={dropDenied ? t('account.dropDenied') : undefined}>
            {/* The Drop is sent to accounts: guests get the sign-in sheet instead of a switch that can't be saved. */}
            {me ? (
              <SwitchRow label={t('account.drop')} hint={t('account.dropHint')} value={me.dropOptIn ?? false} onValueChange={setDrop} />
            ) : (
              <ListRow icon="drop" title={t('account.drop')} subtitle={t('account.dropHint')} onPress={() => gate('follow')} />
            )}
            <ListRow icon="bell" title={t('settings.systemNotifications')} onPress={openNotificationSettings} />
          </Section>
        ) : null}

        {native ? (
          <Section>
            <SwitchRow
              label={t('settings.haptics')}
              hint={t('settings.hapticsHint')}
              value={haptics}
              onValueChange={(on) => {
                setHaptics(on);
                saveHaptics(on);
                setHapticsEnabled(on);
              }}
            />
          </Section>
        ) : null}
        {/* Web too: the welcome card is there as well. */}
        <Section>
          <ListRow
            icon="repeat"
            title={t('settings.tipsReset')}
            subtitle={t('settings.tipsResetHint')}
            onPress={() => {
              resetTips();
              haptic.success();
              toast.show(t('settings.tipsResetDone'));
            }}
          />
        </Section>

        {crew ? (
          <Appear>
            <Section title={t('social.crew.title')}>
              <CrewVisibleSwitch visible={crew.visible} />
            </Section>
          </Appear>
        ) : null}

        {/* Slides down to make room for it. */}
        <Appear>
          <Section title={t('settings.legal')} footer={version ? t('settings.version', { version }) : undefined}>
            <ListRow icon="idCard" title={t('settings.imprint')} href={'/legal/imprint' as Href} />
            <ListRow icon="shield" title={t('settings.privacy')} href={'/legal/privacy' as Href} />
            <ListRow icon="help" title={t('settings.terms')} href={'/legal/terms' as Href} />
            <ListRow icon="store" title={t('settings.partners')} href={'/legal/partners' as Href} />
            <ListRow icon="info" title={t('settings.credits')} href={'/legal/credits' as Href} />
            <ListRow icon="mail" title={t('settings.contact')} subtitle={CONTACT} href={`mailto:${CONTACT}`} />
          </Section>
        </Appear>
      </LayoutAnimationConfig>
    </Page>
  );
}
