import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

export default function MapTabLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="map" options={{ title: t('map.title') }} />
    </Stack>
  );
}
