import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

// Tab roots have no bar: every tab starts with the same display-font title in its content (`TitledScreen`).
// Konto's pages and sheets are on the root stack (src/app/_layout.tsx), so one sheet serves the tab and its pages.
export default function AccountTabLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="account" options={{ title: t('account.title'), headerShown: false }} />
    </Stack>
  );
}
