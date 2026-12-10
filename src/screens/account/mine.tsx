import { useQuery } from 'convex/react';
import { reloadAppAsync } from 'expo';
import * as Application from 'expo-application';
import * as Linking from 'expo-linking';
import { type Href } from 'expo-router';
import { useState } from 'react';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Page } from '@/components/page';
import { Segmented } from '@/components/segmented';
import { useMe } from '@/hooks/use-me';
import { useGate } from '@/hooks/use-nudge';
import { usePushSettings } from '@/hooks/use-push-settings';
import { t } from '@/i18n';
import { CrewVisibleSwitch, Following } from '@/screens/crew';
import { SignOff } from '@/screens/account/sign-off';
import { MyLists } from '@/screens/list';
import { CONTACT } from '@/screens/site/shell';
import { countingOn, saveCounting } from '@/utils/counting';
import { haptic, setHapticsEnabled } from '@/utils/haptics';
import { resetTips } from '@/utils/tips';
import { hapticsOn, saveAppearance, savedAppearance, savedLanguage, saveHaptics, saveLanguage, type Appearance, type Language } from '@/utils/prefs';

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
const native = process.env.EXPO_OS !== 'web';

/** The phone's notification settings for mitda: on Android its own page (app info is two taps further), else the app's settings. */
const openNotificationSettings = () =>
  process.env.EXPO_OS === 'android'
    ? Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [{ key: 'android.provider.extra.APP_PACKAGE', value: Application.applicationId ?? '' }]).catch(() => Linking.openSettings())
    : Linking.openSettings();

const PUSH_ICON = { drop: 'drop', plans: 'plans', places: 'place', morning: 'morning' } as const;
const phoneSettings = <ListRow key="phone" icon="bell" title={t('settings.systemNotifications')} subtitle={t('settings.systemNotificationsHint')} accessory="external" onPress={openNotificationSettings} />;

/**
 * Einstellungen: what this phone shows and does (appearance, language, haptics; kept on the device), what reaches you
 * (the four kinds of push, the system's notification settings), what your crew sees, then the legal pages and a way to reach us.
 */
export function SettingsScreen() {
  const me = useMe();
  const gate = useGate();
  const toast = useToast();
  const crew = useQuery(api.crew.list, me ? {} : 'skip');
  const push = usePushSettings(me);
  const [appearance, setAppearance] = useState(savedAppearance);
  const [haptics, setHaptics] = useState(hapticsOn);
  const [counting, setCounting] = useState(countingOn);
  // Texts and date formats are read once at startup, so a new language means a quick restart.
  const setLanguage = (value: Language) => {
    saveLanguage(value);
    if (native) reloadAppAsync().catch(() => {});
    else window.location.reload();
  };

  return (
    <Page title={t('account.settings')}>
      {/* What is there on opening is simply there; only the crew switch, which loads a moment later, fades in. */}
      <LayoutAnimationConfig skipEntering>
        {native ? (
          <Section bare title={t('settings.appearance')}>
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
          </Section>
        ) : null}

        <Section bare title={t('settings.language')} footer={t('settings.languageHint')}>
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
        </Section>

        {/* Push only: the web has none, so nothing to switch there. */}
        {native ? (
          <Section title={t('settings.notifications')}>
            {/* The phone doesn't allow notifications: the reason and the way out lead, the switches keep their state but can't be moved. */}
            {push.off ? <ListRow key="off" above={<ThemedText>{t('common.pushOff')}</ThemedText>} /> : null}
            {push.off ? phoneSettings : null}
            {push.kinds.map((kind) =>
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
            {push.off ? null : phoneSettings}
          </Section>
        ) : null}

        {native ? (
          <Section>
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
          </Section>
        ) : null}
        {/* Web too: the welcome card is there as well. */}
        <Section>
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

        {/* The objection to being counted (Art. 21 GDPR, docs/tech/NUMBERS.md): on the device, so guests have it too. */}
        <Section>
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

        {crew ? (
          <Appear>
            <Section title={t('social.crew.title')}>
              <CrewVisibleSwitch visible={crew.visible} />
            </Section>
          </Appear>
        ) : null}

        {/* Slides down to make room for it. */}
        <Appear>
          <Section title={t('settings.legal')}>
            <ListRow icon="idCard" title={t('settings.imprint')} href={'/legal/imprint' as Href} />
            <ListRow icon="shield" title={t('settings.privacy')} href={'/legal/privacy' as Href} />
            <ListRow icon="terms" title={t('settings.terms')} href={'/legal/terms' as Href} />
            <ListRow icon="partnerTerms" title={t('settings.partners')} href={'/legal/partners' as Href} />
            <ListRow icon="thanks" title={t('settings.credits')} href={'/legal/credits' as Href} />
            <ListRow icon="mail" title={t('settings.contact')} subtitle={CONTACT} accessory="external" href={`mailto:${CONTACT}`} />
          </Section>
        </Appear>
        {/* The very end: the city it is made in, and the version. */}
        <Appear>
          <SignOff />
        </Appear>
      </LayoutAnimationConfig>
    </Page>
  );
}
