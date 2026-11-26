import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

const sheet = { headerShown: false, presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true } as const;

// Tab roots have no bar: every tab starts with the same display-font title in its content (ScreenTitle).
export default function AccountTabLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="account" options={{ title: t('account.title'), headerShown: false }} />
      {/* Same sheet as the age question, so the three profile rows behave alike. */}
      <Stack.Screen name="profile-name" options={{ title: t('account.name'), ...sheet }} />
      <Stack.Screen name="profile-interests" options={{ title: t('account.interests'), ...sheet }} />
    </Stack>
  );
}
