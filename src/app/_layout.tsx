import { useFonts } from '@expo-google-fonts/unbounded/useFonts';
import { Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded/800ExtraBold';
import { ConvexProvider, ConvexReactClient } from 'convex/react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';

import { colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';

// Deep links (shared /e/:id, /p/:id) get the feed underneath, so there is always a way back.
export const unstable_settings = { initialRouteName: 'index' };

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url) throw new Error('EXPO_PUBLIC_CONVEX_URL is not set (see .env.example)');
const convex = new ConvexReactClient(url);

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts({ Unbounded_800ExtraBold });
  // Native: hold the first frame (splash stays up) until the display font is ready. Web never blocks on fonts.
  if (!fontsLoaded && process.env.EXPO_OS !== 'web') return null;

  return (
    <ConvexProvider client={convex}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        {/* Native chrome only: no custom bar backgrounds, so iOS draws Liquid Glass + scroll-edge effects. */}
        <Stack
          screenOptions={{
            headerBackButtonDisplayMode: 'minimal',
            headerTransparent: process.env.EXPO_OS === 'ios',
            headerShadowVisible: false,
            headerLargeTitleShadowVisible: false,
            headerLargeStyle: { backgroundColor: 'transparent' },
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="index" options={{ title: t('feed.title'), headerLargeTitleEnabled: true }} />
        </Stack>
      </ThemeProvider>
    </ConvexProvider>
  );
}
