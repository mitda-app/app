import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { useFonts } from '@expo-google-fonts/unbounded/useFonts';
import { Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded/800ExtraBold';
import { ConvexReactClient } from 'convex/react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { api } from '@convex/_generated/api';
import { ClaimGuestVotes } from '@/components/claim-guest-votes';
import { DeviceSync } from '@/components/device-sync';
import { InstallReferrer } from '@/components/install-referrer';
import { SetupGate } from '@/components/setup-gate';
import { ToastProvider } from '@/components/toast';
import { UpdateGate } from '@/components/update-gate';
import { sheetScreenOptions, useStackScreenOptions } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { ResumeInvite } from '@/screens/invite';
import { ScreenMessage } from '@/components/screen-state';
import { Lost } from '@/screens/site/lost';
import { reportError, withErrorReports } from '@/utils/error-reports';
import { applyAppearance, savedAppearance } from '@/utils/prefs';
import { Push } from '@/utils/push';
import { QuickActionRoutes } from '@/utils/quick-actions';
// Sets up the Android Heimweg push task before any push arrives (docs/tech/TRANSIT.md "Live surface (native)").
import '@/live/heimweg';

// Deep links (shared /e/:id, /p/:id, /v/:token) get the feed underneath, so there is always a way back.
export const unstable_settings = { anchor: '(tabs)' };

applyAppearance(savedAppearance());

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

/**
 * Anything that throws and no route catches: the site's error page on the web (docs/tech/SITE.md "Error pages"), a retry
 * in the app. Renders outside this layout's providers, so neither may need Convex.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => void reportError(error), [error]); // caught here, so the reporter never sees it on its own
  if (process.env.EXPO_OS === 'web') return <Lost kind="broken" retry={retry} />;
  return <ScreenMessage icon="offline" title={t('site.lost.broken.title')} body={t('site.lost.broken.body')} action={{ label: t('site.lost.retry'), onPress: retry }} />;
}

export default withErrorReports(RootLayout);

function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts(fonts);
  const stackScreenOptions = useStackScreenOptions();
  // Native: hold the first frame (splash stays up) until the display font is ready. Web never blocks on fonts.
  if (!fontsLoaded && process.env.EXPO_OS !== 'web') return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <ConvexAuthProvider
      client={convex}
      storage={storage}
      api={{ refreshSession: api.auth.refreshSession, signOut: api.auth.signOut, isAuthenticated: api.auth.isAuthenticated }}>
      {/* Above every screen and their error boundary: a build too old for the backend sees only the update screen. */}
      <UpdateGate>
      <ClaimGuestVotes />
      <DeviceSync />
      <ResumeInvite />
      <SetupGate />
      <InstallReferrer />
      {/* Push token + tapped notifications; web has no push. */}
      {process.env.EXPO_OS === 'web' ? null : <Push />}
      <QuickActionRoutes />
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <ToastProvider>
        <Stack screenOptions={stackScreenOptions}>
          {/* Bottom tab bar; each tab's own stack owns its header. */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="share/[token]"
            options={{ title: t('share.title'), ...sheetScreenOptions }}
          />
          <Stack.Screen name="auth/link" options={{ title: t('account.title') }} />
          <Stack.Screen name="auth/app" options={{ headerShown: false, animation: 'none' }} />
          {/* Sign-in and setup: the full-screen brand poster (BRAND.md), and the nudge as a native sheet. */}
          <Stack.Screen name="welcome" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="setup" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen
            name="nudge"
            options={{ title: t('account.title'), ...sheetScreenOptions }}
          />
          {/* Bans: the full ban's screen can't be left, the account ban's popup can. SetupGate opens and closes both. */}
          <Stack.Screen name="blocked" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="banned" options={sheetScreenOptions} />
          <Stack.Screen
            name="age"
            options={{ title: t('age.title'), ...sheetScreenOptions }}
          />
          {/* Switch region (Account; only offered with 2+ regions). */}
          <Stack.Screen name="region" options={{ title: t('account.region'), ...sheetScreenOptions }} />
          {/* Home stop for "Wie komm ich heim?" (docs/tech/TRANSIT.md). */}
          {/* confirm(): our "are you sure?" sheet, never a native alert. */}
          <Stack.Screen name="confirm" options={sheetScreenOptions} />
          <Stack.Screen name="home" options={{ title: t('home.title'), ...sheetScreenOptions }} />
          {/* Entdecken's filters, opened by the button next to its title. */}
          <Stack.Screen name="filter" options={{ title: t('filter.open'), ...sheetScreenOptions }} />
          {/* "Warum sehe ich das?" behind a pick's reason line (docs/tech/RANKING.md "Weniger davon"). */}
          <Stack.Screen name="why" options={{ title: t('less.title'), ...sheetScreenOptions }} />
          <Stack.Screen name="report" options={{ title: t('report.link') }} />
          <Stack.Screen name="hours-thanks" options={{ title: t('hours.thanksTitle'), ...sheetScreenOptions }} />
          {/* Redeem a deal: group size in a sheet, then the live screen staff look at (docs/tech/MANAGE.md "Redemption"). */}
          <Stack.Screen
            name="redeem/index"
            options={{ title: t('redeem.action'), ...sheetScreenOptions }}
          />
          <Stack.Screen name="redeem/[id]" options={{ title: t('redeem.live.heading'), headerShown: false, presentation: 'fullScreenModal' }} />
          {/* Wochenend-Drop; the push's deep link lands here with the feed underneath. */}
          <Stack.Screen name="drop" options={{ title: t('drop.label') }} />
          <Stack.Screen name="surprise" options={{ title: t('surprise.title') }} />
          {/* Social (docs/tech/SOCIAL.md): compose steps are native sheets; the crew screen and a shared list are normal pages. */}
          <Stack.Screen
            name="round/new"
            options={{ title: t('social.rounds.open'), ...sheetScreenOptions }}
          />
          <Stack.Screen
            name="save"
            options={{ title: t('social.lists.sheetTitle'), ...sheetScreenOptions }}
          />
          <Stack.Screen name="follow" options={{ title: t('social.crew.followSheetTitle'), ...sheetScreenOptions }} />
          <Stack.Screen name="crew" options={{ title: t('social.crew.title') }} />
          <Stack.Screen name="following" options={{ title: t('social.crew.following') }} />
          <Stack.Screen name="saved" options={{ title: t('social.lists.mine') }} />
          <Stack.Screen name="settings" options={{ title: t('account.settings') }} />
          {/* Public, signed in or not; on the web these are the mitda.de legal pages. */}
          <Stack.Screen name="legal/imprint" options={{ title: t('settings.imprint') }} />
          <Stack.Screen name="legal/privacy" options={{ title: t('settings.privacy') }} />
          <Stack.Screen name="legal/terms" options={{ title: t('settings.terms') }} />
          {/* The public site (docs/tech/SITE.md): on the web its own nav, no bar; in the app a normal pushed page. */}
          <Stack.Screen name="hallo" options={{ title: 'mitda', headerTitle: '', headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="about" options={{ title: t('site.nav.about'), headerTitle: '', headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="for-places" options={{ title: t('site.nav.venues'), headerTitle: '', headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="get" options={{ title: t('get.title'), headerTitle: '', headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="+not-found" options={{ title: t('site.lost.missing.title'), headerTitle: '', headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="l/[token]" options={{ title: t('social.lists.label') }} />
          <Stack.Screen name="invite/[token]" options={{ title: t('manage.team.inviteTitle') }} />
          {/* The nested stack in manage/_layout owns the header. */}
          <Stack.Screen name="manage" options={{ headerShown: false }} />
        </Stack>
        </ToastProvider>
      </ThemeProvider>
      </UpdateGate>
    </ConvexAuthProvider>
    </GestureHandlerRootView>
  );
}
