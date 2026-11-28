import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

// Tab roots have no bar. The map has no title either: only its pinned controls (TitledScreen).
export default function MapTabLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="map" options={{ title: t('map.title'), headerShown: false }} />
    </Stack>
  );
}
