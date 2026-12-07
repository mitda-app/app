import { Stack } from 'expo-router';

import { sheetScreenOptions, useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

const sheet = sheetScreenOptions;

// Tab roots have no bar: every tab starts with the same display-font title in its content (`TitledScreen`).
export default function AccountTabLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="account" options={{ title: t('account.title'), headerShown: false }} />
      {/* Same sheet as the age question, so the three profile rows behave alike. */}
      <Stack.Screen name="profile-name" options={{ title: t('account.name'), ...sheet }} />
      <Stack.Screen name="profile-interests" options={{ title: t('account.interests'), ...sheet }} />
      <Stack.Screen name="sign-in-methods" options={{ title: t('signIns.row'), ...sheet }} />
      <Stack.Screen name="sign-out" options={{ title: t('account.signOut'), ...sheet }} />
      <Stack.Screen name="delete-account" options={{ title: t('account.delete'), ...sheet }} />
    </Stack>
  );
}
