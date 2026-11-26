import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { useFonts } from '@expo-google-fonts/unbounded/useFonts';
import { Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded/800ExtraBold';
import { ConvexReactClient } from 'convex/react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SecureStore from 'expo-secure-store';

import { api } from '@convex/_generated/api';
import { ClaimGuestVotes } from '@/components/claim-guest-votes';
import { SetupGate } from '@/components/setup-gate';
import { stackScreenOptions } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { ResumeInvite } from '@/screens/invite';
import { Push } from '@/utils/push';

// Deep links (shared /e/:id, /p/:id, /v/:token) get the feed underneath, so there is always a way back.
export const unstable_settings = { anchor: '(tabs)' };

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url) throw new Error('EXPO_PUBLIC_CONVEX_URL is not set (see .env.example)');
const convex = new ConvexReactClient(url);

// Sessions survive app restarts in the keychain / keystore. Web uses the provider's localStorage default.
const storage =
  process.env.EXPO_OS === 'web'
    ? undefined
    : { getItem: SecureStore.getItemAsync, setItem: SecureStore.setItemAsync, removeItem: SecureStore.deleteItemAsync };

// The DM Sans body font is only used on the web vote page (BRAND.md), so native doesn't load it.
const fonts = process.env.EXPO_OS === 'web' ? { Unbounded_800ExtraBold, DMSans_400Regular, DMSans_700Bold } : { Unbounded_800ExtraBold };

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts(fonts);
  // Native: hold the first frame (splash stays up) until the display font is ready. Web never blocks on fonts.
  if (!fontsLoaded && process.env.EXPO_OS !== 'web') return null;

  return (
    <ConvexAuthProvider
      client={convex}
      storage={storage}
      api={{ refreshSession: api.auth.refreshSession, signOut: api.auth.signOut, isAuthenticated: api.auth.isAuthenticated }}>
      <ClaimGuestVotes />
      <ResumeInvite />
      <SetupGate />
      {/* Push token + tapped notifications; web has no push. */}
      {process.env.EXPO_OS === 'web' ? null : <Push />}
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={stackScreenOptions}>
          {/* Bottom tab bar; each tab's own stack owns its header. */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="share/[token]"
            options={{ title: t('share.title'), headerShown: false, presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true }}
          />
          <Stack.Screen name="auth/link" options={{ title: t('account.title') }} />
          <Stack.Screen name="auth/app" options={{ headerShown: false, animation: 'none' }} />
          {/* Sign-in and setup: the full-screen brand poster (BRAND.md), and the nudge as a native sheet. */}
          <Stack.Screen name="welcome" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="setup" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen
            name="nudge"
            options={{ headerShown: false, presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true }}
          />
          <Stack.Screen
            name="age"
            options={{ title: t('age.title'), headerShown: false, presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true }}
          />
          {/* Redeem a deal: group size in a sheet, then the live screen staff look at (docs/tech/MANAGE.md "Redemption"). */}
          <Stack.Screen
            name="redeem/index"
            options={{ title: t('redeem.action'), headerShown: false, presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true }}
          />
          <Stack.Screen name="redeem/[id]" options={{ title: t('redeem.live.heading'), headerShown: false, presentation: 'fullScreenModal' }} />
          {/* Wochenend-Drop; the push's deep link lands here with the feed underneath. */}
          <Stack.Screen name="drop" options={{ title: t('drop.label') }} />
          <Stack.Screen name="surprise" options={{ title: t('surprise.title') }} />
          <Stack.Screen name="invite/[token]" options={{ title: t('manage.team.inviteTitle') }} />
          {/* The nested stack in manage/_layout owns the header. */}
          <Stack.Screen name="manage" options={{ headerShown: false }} />
        </Stack>
      </ThemeProvider>
    </ConvexAuthProvider>
  );
}
