import { Stack } from 'expo-router';

import { noBarTitle, useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';

// iOS: the one tab root with a native bar, for the system's search field (iOS 26: in the tab bar's search button).
// Android and web: no bar; the field is pinned under the title like every tab's controls (`TitledScreen`).
export default function SearchTabLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      {/* No bar title: the display title is in the content, like every tab root. `title` names the web's document ("Suche · mitda"). */}
      <Stack.Screen name="search" options={{ title: t('search.title'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS === 'ios' }} />
    </Stack>
  );
}
