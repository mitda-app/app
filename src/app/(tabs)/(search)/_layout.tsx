import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

// The one tab root with a native bar: the search field lives in it (iOS 26: in the tab bar's search button).
export default function SearchTabLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="search" options={{ title: t('search.title') }} />
    </Stack>
  );
}
