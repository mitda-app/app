import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/constants/theme';

// The redemption screen's own stack inside its full-screen modal: the claimed screen shows the native bar and the live
// screen hides it. iOS remounts a modal's content when its own bar comes or goes (react-native-screens), which here
// looped (bar on, remount, loading without the bar, remount …); a screen in a stack may toggle it freely.
export default function RedeemLayout() {
  const stackScreenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
