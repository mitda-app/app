import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

// Tab roots have no bar: every tab starts with the same display-font title in its content (`TitledScreen`).
export default function FeedTabLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: t('feed.title'), headerShown: false }} />
    </Stack>
  );
}
