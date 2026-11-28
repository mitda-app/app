import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/constants/theme';

// The one tab root with a native bar: the search field lives in it (iOS 26: in the tab bar's search button).
export default function SearchTabLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      {/* No bar title: the display title is in the content, like every tab root. The tab keeps its label. */}
      <Stack.Screen name="search" options={{ title: '' }} />
    </Stack>
  );
}
