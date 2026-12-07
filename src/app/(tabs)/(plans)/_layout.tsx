import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

// Tab roots have no bar: every tab starts with the same display-font title in its content (`TitledScreen`).
export default function PlansTabLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="plans" options={{ title: t('plans.title'), headerShown: false }} />
    </Stack>
  );
}
