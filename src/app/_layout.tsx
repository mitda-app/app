import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { useFonts } from '@expo-google-fonts/unbounded/useFonts';
import { Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded/800ExtraBold';
import { Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { api } from '@convex/_generated/api';
import { ClaimGuestVotes } from '@/components/claim-guest-votes';
import { DocumentTitle } from '@/components/document-title';
import { DeviceSync } from '@/components/device-sync';
import { InstallReferrer } from '@/components/install-referrer';
import { Pulse } from '@/components/pulse';
import { SetupGate } from '@/components/setup-gate';
import { FirstLanguage } from '@/screens/account/language';
import { TermsAsk } from '@/screens/legal/sheets';
import { TonightHint } from '@/components/tonight-hint';
import { ToastProvider } from '@/components/toast';
import { UpdateGate } from '@/components/update-gate';
import { colors, navigationTheme, noBarTitle, sheetScreenOptions, useStackScreenOptions } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { ResumeInvite } from '@/components/resume-invite';
import { ResumeAsk } from '@/hooks/use-nudge';
import { RootError } from '@/components/root-error';
import { convex } from '@/utils/convex';
import { Flags } from '@/utils/flags';
import { reportError, withErrorReports } from '@/utils/error-reports';
import { applyAppearance, savedAppearance } from '@/utils/prefs';
import { Push } from '@/utils/push';
import { DealLiveSync } from '@/live/deal-live-sync';
import { HeimwegSync } from '@/live/heimweg-sync';
import { HomeNudge } from '@/live/home-nudge';
import { RoundLiveSync } from '@/live/round-live-sync';
import { WelcomeBack } from '@/live/welcome-back';
import { QuickActionRoutes } from '@/utils/quick-actions';
import { noteReview } from '@/utils/store-review';
// Sets up the Android Heimweg push task before any push arrives (docs/tech/TRANSIT.md "Live surface (native)").
import '@/live/heimweg';
import { WidgetSync } from '@/widgets/sync';

// Deep links (shared /e/:id, /p/:id, /v/:token) get the feed underneath, so there is always a way back.
export const unstable_settings = { anchor: '(tabs)' };

// A page opened from a shared link: on the web no app bar, its wordmark leads home (PLATFORMS.md "Web rules").
const linkPage = { headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' };

applyAppearance(savedAppearance());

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
  useEffect(() => {
    reportError(error); // caught here, so the reporter never sees it on its own
    noteReview('crash');
  }, [error]);
  return <RootError retry={retry} />;
}

export default withErrorReports(RootLayout);

function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts(fonts);
  const stackScreenOptions = useStackScreenOptions();
  // Android: the window behind the first frame and every transition is the canvas, not the theme's white.
  useEffect(() => {
    if (process.env.EXPO_OS === 'android') void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colorScheme]);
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
      {/* Flags (docs/tech/FLAGS.md): on a first start the splash waits up to 800 ms for them. */}
      <Flags>
      <ClaimGuestVotes />
      <DeviceSync />
      <Pulse />
      <ResumeInvite />
      <SetupGate />
      <ResumeAsk />
      <TermsAsk />
      <FirstLanguage />
      <InstallReferrer />
      <TonightHint />
      {/* Push token + tapped notifications; web has no push. */}
      {process.env.EXPO_OS === 'web' ? null : <Push />}
      {process.env.EXPO_OS === 'web' ? null : <RoundLiveSync />}
      {/* A secured deal's live surface is driven by the redeem screen; this clears one left over (src/live/deal-live-sync.tsx). */}
      {process.env.EXPO_OS === 'web' ? null : <DealLiveSync />}
      {/* The night's Heimweg without its page open: live surface, its push token, the arrival nudge (docs/tech/TRANSIT.md). */}
      {process.env.EXPO_OS === 'web' ? null : <HeimwegSync />}
      {process.env.EXPO_OS === 'web' ? null : <WidgetSync />}
      <QuickActionRoutes />
      {/* Web: the tab's title follows the page (docs/tech/SEO.md). */}
      {process.env.EXPO_OS === 'web' ? <DocumentTitle /> : null}
      {/* Android: status bar icons follow the app's scheme; screens that need otherwise mount their own (stacked on top). */}
      {process.env.EXPO_OS === 'android' ? <StatusBar style="auto" /> : null}
      <ThemeProvider value={navigationTheme(colorScheme === 'dark')}>
        {/* Android colours can't adapt in place (theme.ts `colors`), so a scheme switch remounts the screens. The
            navigation state lives in the container and stays: the same pages come back in the new colours. */}
        <ToastProvider key={process.env.EXPO_OS === 'android' ? (colorScheme ?? 'light') : undefined}>
        {/* "Gut heimgekommen?": its toast needs the provider; web has no local notifications. */}
        {process.env.EXPO_OS === 'web' ? null : <HomeNudge />}
        <WelcomeBack />
        <Stack screenOptions={stackScreenOptions}>
          {/* Bottom tab bar; each tab's own stack owns its header. */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="share/[token]"
            options={{ title: t('share.title'), ...sheetScreenOptions }}
          />
          <Stack.Screen name="auth/link" options={{ title: t('account.title'), headerTitle: noBarTitle }} />
          <Stack.Screen name="auth/app" options={{ title: t('account.title'), headerShown: false, animation: 'none' }} />
          {/* Sign-in and setup: the full-screen brand poster (BRAND.md), and the nudge as a native sheet. */}
          <Stack.Screen name="welcome" options={{ title: t('account.title'), headerShown: false, presentation: 'fullScreenModal' }} />
          {/* A guest's interest poster, opened from Konto (docs/tech/AUTH.md "Guest interests"). */}
          <Stack.Screen name="start" options={{ title: t('setup.interestsTitle'), headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="setup" options={{ title: t('account.title'), headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen
            name="nudge"
            options={{ title: t('account.title'), ...sheetScreenOptions }}
          />
          {/* Bans: the full ban's screen can't be left, the account ban's popup can. SetupGate opens and closes both. */}
          <Stack.Screen name="blocked" options={{ title: t('blocked.title'), headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="banned" options={{ title: t('banned.title'), ...sheetScreenOptions }} />
          <Stack.Screen
            name="age"
            options={{ title: t('account.age'), ...sheetScreenOptions }}
          />
          {/* Switch region (Account; only offered with 2+ regions). */}
          <Stack.Screen name="region" options={{ title: t('account.region'), ...sheetScreenOptions }} />
          {/* What the legal texts promise (docs/tech/LEGAL.md): consent to changed terms, the account's data as a file. */}
          <Stack.Screen name="terms-update" options={{ title: t('privacy.terms.row'), ...sheetScreenOptions }} />
          <Stack.Screen name="terms-due" options={{ title: t('privacy.terms.row'), headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="my-data" options={{ title: t('privacy.data.row'), ...sheetScreenOptions }} />
          {/* confirm(): our "are you sure?" sheet, never a native alert. */}
          <Stack.Screen name="confirm" options={sheetScreenOptions} />
          {/* The dashboard's one sheet for a small editor (src/components/route-sheet.tsx `RouteSheet`). */}
          <Stack.Screen name="edit-sheet" options={sheetScreenOptions} />
          {/* Festmachen on a tie of two: the coin decides (src/screens/plans/coin.tsx). */}
          <Stack.Screen name="coin" options={sheetScreenOptions} />
          {/* The admin chat's Antwort-Knöpfe and saved replies (src/screens/manage/admin/chat-sheet). */}
          <Stack.Screen name="chat-sheet" options={sheetScreenOptions} />
          {/* The announcement builder's sheets (src/screens/manage/admin/announcements): picture, text, link, who, when, publish. */}
          <Stack.Screen name="announce-sheet" options={sheetScreenOptions} />
          {/* Team (Mein Place): invite a person (role, then QR code and link) and one member's role. */}
          <Stack.Screen name="team-invite" options={{ title: t('manage.team.invite'), ...sheetScreenOptions }} />
          <Stack.Screen name="team-member" options={{ title: t('manage.team.title'), ...sheetScreenOptions }} />
          {/* One fact's editor (dashboard tiles): long forms, and a sheet cannot scroll, so a modal page; the dialog on web. */}
          <Stack.Screen name="fact" options={process.env.EXPO_OS === 'web' ? sheetScreenOptions : { presentation: 'modal' }} />
          {/* A Schalter's editor (admin flags): the same surface as a fact's, for the same reason. */}
          <Stack.Screen name="flag-edit" options={{ title: t('manage.flags.title'), ...(process.env.EXPO_OS === 'web' ? sheetScreenOptions : { presentation: 'modal' }) }} />
          {/* Home stop for "Wie komm ich heim?" (docs/tech/TRANSIT.md). */}
          <Stack.Screen name="home" options={{ title: t('account.home'), ...sheetScreenOptions }} />
          {/* "Link einfügen" on the Pläne tab: a vote made in the browser comes into the app (docs/tech/CONVERSION.md). */}
          <Stack.Screen name="plan-link" options={{ title: t('planTab.link'), ...sheetScreenOptions }} />
          {/* The plan tray opened: a tap on Entdecken's plan bar. */}
          <Stack.Screen name="plan" options={{ title: t('plan.yours'), ...sheetScreenOptions }} />
          {/* Einladungen (docs/tech/INVITATIONS.md): the sheet one is made or changed in, and a guest's name. */}
          <Stack.Screen name="gather" options={{ title: t('gather.yours'), ...sheetScreenOptions }} />
          <Stack.Screen name="gather-name" options={{ title: t('gather.page.askName'), ...sheetScreenOptions }} />
          <Stack.Screen name="gather-publish" options={{ title: t('gather.ask.entry'), ...sheetScreenOptions }} />
          {/* Entdecken's filters, opened by the button next to its title: five groups, and a sheet cannot scroll, so a modal page; the dialog on web. */}
          <Stack.Screen name="filter" options={{ title: t('filter.open'), ...(process.env.EXPO_OS === 'web' ? sheetScreenOptions : { presentation: 'modal' }) }} />
          <Stack.Screen name="kino-filter" options={{ title: t('kino.filterOpen'), ...(process.env.EXPO_OS === 'web' ? sheetScreenOptions : { presentation: 'modal' }) }} />
          {/* Where: the pin next to the filter button (a town, a distance, or a search for another city). */}
          <Stack.Screen name="place" options={{ title: t('filter.placeOpen'), ...sheetScreenOptions }} />
          {/* A Place's preview over the map (a tap on a pin): the sheet stays low and the map above it live and undimmed. */}
          <Stack.Screen name="map-place" options={{ title: t('map.title'), ...sheetScreenOptions, sheetLargestUndimmedDetentIndex: 'last' }} />
          {/* "Warum sehe ich das?" behind a pick's reason line (docs/tech/RANKING.md "Weniger davon"). */}
          <Stack.Screen name="why" options={{ title: t('less.title'), ...sheetScreenOptions }} />
          {/* "Verwalten": an admin's or a Place team's actions on an event or a Place (src/screens/here). */}
          <Stack.Screen name="here" options={{ title: t('here.manage'), ...sheetScreenOptions }} />
          {/* What a fact of an event or place page means: a tap on a glance chip, a tile or the awareness block. */}
          <Stack.Screen name="facts" options={{ title: t('awareness.title'), ...sheetScreenOptions }} />
          <Stack.Screen name="report" options={{ title: t('report.link') }} />
          <Stack.Screen name="hours-thanks" options={{ title: t('hours.thanksTitle'), ...sheetScreenOptions }} />
          {/* Redeem a deal: group size in a sheet, then the live screen staff look at (docs/tech/MANAGE.md "Redemption"). */}
          <Stack.Screen
            name="redeem/index"
            options={{ title: t('redeem.action'), ...sheetScreenOptions }}
          />
          <Stack.Screen name="redeem/[id]" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          {/* Wochenend-Drop; the push's deep link lands here with the feed underneath. */}
          <Stack.Screen name="drop" options={{ title: t('drop.label'), headerTitle: noBarTitle }} />
          <Stack.Screen name="surprise" options={{ title: t('surprise.title') }} />
          {/* Social (docs/tech/SOCIAL.md): compose steps are native sheets; the crew screen and a shared list are normal pages. */}
          <Stack.Screen
            name="round/new"
            options={{ title: t('social.rounds.open'), ...sheetScreenOptions }}
          />
          <Stack.Screen name="round/edit" options={{ title: t('social.rounds.meetHeading'), ...sheetScreenOptions }} />
          <Stack.Screen name="round/help" options={{ title: t('social.rounds.help.row'), ...sheetScreenOptions }} />
          <Stack.Screen name="r/[id]" options={{ title: t('social.rounds.roundHeading'), ...linkPage }} />
          <Stack.Screen
            name="save"
            options={{ title: t('social.lists.save'), ...sheetScreenOptions }}
          />
          <Stack.Screen name="follow" options={{ title: t('social.crew.follow'), ...sheetScreenOptions }} />
          <Stack.Screen name="crew" options={{ title: t('social.crew.title') }} />
          <Stack.Screen name="crew-link" options={{ title: t('social.crew.link'), ...sheetScreenOptions }} />
          <Stack.Screen name="c/[token]" options={{ title: t('social.crew.title'), ...linkPage }} />
          <Stack.Screen name="following" options={{ title: t('social.crew.following') }} />
          <Stack.Screen name="saved" options={{ title: t('social.lists.mine') }} />
          {/* The cinema programme and the evening around a film (src/screens/kino). */}
          <Stack.Screen name="kino" options={{ title: t('kino.title') }} />
          <Stack.Screen name="kino-evening" options={{ title: t('kino.evening'), ...sheetScreenOptions }} />
          {/* Konto's four doors and "Dein Revier" (src/screens/account), then its sheets. */}
          <Stack.Screen name="for-you" options={{ title: t('konto.you') }} />
          <Stack.Screen name="notifications" options={{ title: t('konto.push') }} />
          <Stack.Screen name="app-settings" options={{ title: t('konto.app') }} />
          <Stack.Screen name="account-data" options={{ title: t('konto.data') }} />
          <Stack.Screen name="turf" options={{ title: t('konto.revier.title') }} />
          <Stack.Screen name="legal/index" options={{ title: t('settings.legal') }} />
          <Stack.Screen name="profile-name" options={{ title: t('account.name'), ...sheetScreenOptions }} />
          <Stack.Screen name="profile-interests" options={{ title: t('account.interests'), ...sheetScreenOptions }} />
          <Stack.Screen name="sign-out" options={{ title: t('account.signOut'), ...sheetScreenOptions }} />
          <Stack.Screen name="delete-account" options={{ title: t('account.delete'), ...sheetScreenOptions }} />
          <Stack.Screen name="feedback" options={{ title: t('account.feedback'), ...sheetScreenOptions }} />
          <Stack.Screen name="language" options={{ title: t('settings.language'), ...sheetScreenOptions }} />
          {/* Public, signed in or not; on the web these are the mitda.de legal pages. */}
          <Stack.Screen name="legal/imprint" options={{ title: t('settings.imprint'), headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="legal/privacy" options={{ title: t('settings.privacy'), headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="legal/terms" options={{ title: t('settings.terms'), headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="legal/ai" options={{ title: t('settings.ai'), headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="legal/credits" options={{ title: t('settings.credits'), headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="legal/giveaways" options={{ title: t('settings.giveaways'), headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="legal/partners" options={{ title: t('settings.partners'), headerShown: process.env.EXPO_OS !== 'web' }} />
          {/* The public site (docs/tech/SITE.md): on the web its own nav, no bar; in the app a normal pushed page. */}
          <Stack.Screen name="hello" options={{ title: t('site.meta.startTitle'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="hello/creator" options={{ title: t('site.creator.pageTitle'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="hello/testflight" options={{ title: t('site.beta.pageTitle'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="about" options={{ title: t('site.nav.about'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="for-places" options={{ title: t('site.nav.venues'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="partners" options={{ title: t('partners.nav.hub'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="for-organizers" options={{ title: t('partners.nav.org'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="for-brands" options={{ title: t('partners.nav.brand'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="for-places/start" options={{ title: t('site.venues.start.pageTitle'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="claim/[code]" options={{ title: t('claim.pageTitle'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="get" options={{ title: t('get.title'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="help/index" options={{ title: t('site.help.nav'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="help/[slug]" options={{ title: t('site.help.nav'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="press" options={{ title: t('site.press.nav'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="changelog" options={{ title: t('site.changelog.nav'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="waitlist" options={{ title: t('site.wait.pageTitle'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="mail-off" options={{ title: t('site.mailOff.pageTitle'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="+not-found" options={{ title: t('site.lost.missing.title'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="l/[token]" options={{ title: t('social.lists.label'), ...linkPage }} />
          {/* Curated lists (docs/tech/GUIDES.md): "Alle Listen", one list (a shared link too), and who wrote it as a sheet. */}
          {/* On the web the first two are pages of the public site (its own nav, no bar), and so is the author's profile everywhere. */}
          <Stack.Screen name="lists/index" options={{ title: t('guides.title'), headerShown: process.env.EXPO_OS !== 'web' }} />
          {/* The hub pages (docs/tech/SEO.md): pages of the public site on the web; the app goes on to Entdecken. */}
          <Stack.Screen name="in/[where]/index" options={{ headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="in/[where]/[topic]" options={{ headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          <Stack.Screen name="lists/[slug]" options={{ title: t('guides.label'), ...linkPage }} />
          <Stack.Screen name="author" options={{ title: t('guides.author.title'), ...sheetScreenOptions }} />
          <Stack.Screen name="by/[slug]" options={{ title: t('site.lists.writes'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
          {/* The address on a Place's printed sign: it only passes through to the Place's page (or the 404). */}
          {/* A Place's link page, and on the web every unknown one-word address: the 404, which brings the site's own header. */}
          <Stack.Screen name="[handle]" options={{ title: 'mitda', ...linkPage }} />
          <Stack.Screen name="s/[code]" options={{ title: 'mitda', ...linkPage }} />
          {/* Their bar carries no title: without this the server's HTML has the route's name ("e/[id]") as its first heading. */}
          <Stack.Screen name="e/[id]" options={{ headerTitle: noBarTitle }} />
          <Stack.Screen name="p/[id]" options={{ headerTitle: noBarTitle }} />
          <Stack.Screen name="f/[id]" options={{ headerTitle: noBarTitle }} />
          <Stack.Screen name="v/[token]" options={{ title: t('vote.title'), ...linkPage }} />
          <Stack.Screen name="g/[token]" options={{ title: t('gather.page.title'), ...linkPage }} />
          {/* A Verlosung (convex/giveaways.ts): "Wer kommt mit?", and one page for the friend's link and everything after it. */}
          <Stack.Screen name="giveaway-enter" options={{ title: t('giveaway.who.title'), ...sheetScreenOptions }} />
          <Stack.Screen name="giveaway/[token]" options={{ title: t('giveaway.title'), ...linkPage }} />
          <Stack.Screen name="a/[token]" options={{ title: t('eveningPage.title'), ...linkPage }} />
          <Stack.Screen name="invite/[token]" options={{ title: t('manage.team.inviteTitle'), ...linkPage }} />
          {/* The nested stack in manage/_layout owns the header. */}
          <Stack.Screen name="manage" options={{ headerShown: false }} />
        </Stack>
        </ToastProvider>
      </ThemeProvider>
      </Flags>
      </UpdateGate>
    </ConvexAuthProvider>
    </GestureHandlerRootView>
  );
}
