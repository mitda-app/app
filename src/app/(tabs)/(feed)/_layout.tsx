import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

export default function FeedTabLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: t('feed.title'), headerLargeTitleEnabled: true }} />
    </Stack>
  );
}
