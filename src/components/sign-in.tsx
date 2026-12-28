import { useSignInWithApple } from '@convex-dev/auth/methods/apple/react';
import { useAuthActions } from '@convex-dev/auth/react';
import { useSendEmailMagicLink, useSignInWithEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react';
import { useSignInWithGoogle } from '@convex-dev/auth/methods/google/react';
import { useOauth, type OauthStartResult } from '@convex-dev/auth/methods/oauth/react';
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { usePathname, useRouter, type Href } from 'expo-router';
import { openAuthSessionAsync } from 'expo-web-browser';
import { useAction, useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, TextInput, View, type ColorValue, type TextInputProps } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LegalNote } from '@/components/legal';
import { MailTypo, useMailTypo } from '@/components/mail-typo';
import { slide, sprung, Swap } from '@/components/motion';
import { PosterCard } from '@/components/poster';
import { StatusLine } from '@/components/status-line';
import { StoryCard, type StoryRow } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { WavingHand } from '@/components/waving-hand';
import { control, iconSize, markSize, providerButton, providerFixed, radius, space, stickerTilt, textFont, type, useBrand, usePoster, withAlpha } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { useFlag } from '@/utils/flags';
import { googleSheet } from '@/utils/google-sheet';
import { savePendingInvite } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { magicLinkError } from '@/utils/magic-link';
import { errorCode, isBanned } from '@/utils/manage-error';
import { appAuthReturnUrl } from '@/utils/site';

type Provider = 'apple' | 'google';
/** Why Apple or Google did not get you in. 'taken': the sign-in to add in Konto is another account's already. */
const providerError = (e: unknown) => (isBanned(e) ? t('auth.errorBanned') : errorCode(e) === 'taken' ? t('signIns.taken') : t('auth.errorGeneric'));

type Start = (options?: { redirectTo?: string }) => Promise<OauthStartResult>;
type Finish = (options: { code: string }) => Promise<{ status: 'complete' } | { status: 'error'; userError: { error: string; cause?: unknown } }>;

/**
 * Native OAuth: the library only returns to http(s) origins, so the provider sends the browser to our HTTP action
 * /auth/app, which redirects to the app (`to`); the in-app browser session catches that. `to` is mitda://auth/app in a
 * build and exp://…/--/auth/app in Expo Go, which doesn't own the mitda scheme (the browser would hang on Android).
 * Web: the library navigates itself and finishes on return (ambient callback in ConvexAuthProvider).
 */
async function oauth(start: Start, finish: Finish): Promise<boolean> {
  if (process.env.EXPO_OS === 'web') {
    const r = await start();
    return r.status === 'redirect';
  }
  const to = Linking.createURL('auth/app');
  const r = await start({ redirectTo: `${appAuthReturnUrl}?to=${encodeURIComponent(to)}` });
  if (r.status !== 'redirect') return false;
  // Google would silently reuse the browser's signed-in account; always show its account chooser.
  if (r.redirect.host === 'accounts.google.com') r.redirect.searchParams.set('prompt', 'select_account');
  const result = await openAuthSessionAsync(r.redirect.toString(), to);
  if (result.type !== 'success') return true; // user closed the sheet: not an error
  const code = new URL(result.url).searchParams.get('convexAuthCode');
  if (!code) return false;
  const done = await finish({ code });
  // The backend said no and why (a banned Apple/Google account, a sign-in that is another account's): thrown, so the buttons say it.
  if (done.status === 'error' && errorCode(done.userError.cause)) throw done.userError.cause;
  return done.status === 'complete';
}

// iOS builds: Apple's own sheet, no website. Expo Go's tokens are for Expo's app, which the server refuses: browser there.
const nativeApple = process.env.EXPO_OS === 'ios' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type SetSession = ReturnType<typeof useAuthActions>['setSession'];
type NativeResult = { status: 'complete'; tokens: object } | { status: 'error'; userError: { error: string } };

/**
 * Hands a native sheet's token to the server, which checks it, and takes the session it answers with. When the token
 * names a key the server lacks (the provider rotated them), the server fetches the keys and the app tries once more.
 */
async function redeem<Args>(signIn: (args: Args) => Promise<NativeResult>, refreshKeys: () => Promise<null>, args: Args, setSession: SetSession): Promise<boolean> {
  let r = await signIn(args);
  if (r.status === 'error' && r.userError.error === 'KEYS') {
    await refreshKeys();
    r = await signIn(args);
  }
  // Adding it in Konto: another account's already, or a banned Apple ID or Google account. Thrown, so the buttons say which.
  if (r.status === 'error' && (r.userError.error === 'TAKEN' || r.userError.error === 'BANNED')) throw new ConvexError(r.userError.error.toLowerCase());
  if (r.status !== 'complete') return false;
  await setSession(r.tokens as unknown as Parameters<SetSession>[0]);
  return true;
}

/**
 * Sign in with Apple's native sheet: its identity token goes to the server (auth.signInWithAppleNative), which checks it.
 * `link`: the Apple account is added to the signed-in account (Konto → "Anmeldung").
 */
function useNativeApple(link: boolean) {
  const signIn = useMutation(api.auth.signInWithAppleNative);
  const refreshKeys = useAction(api.auth.refreshAppleKeys);
  const { setSession } = useAuthActions();
  return async (): Promise<boolean> => {
    let cred: AppleAuthentication.AppleAuthenticationCredential;
    try {
      cred = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return true; // closed the sheet: not an error
      throw e;
    }
    if (!cred.identityToken) return false;
    // Apple gives the name on the first sign-in only.
    const name = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ') || undefined;
    return redeem(signIn, refreshKeys, { identityToken: cred.identityToken, name, ...(link && { link }) }, setSession);
  };
}

/**
 * Sign in with Google's account sheet on Android, the sibling of Apple's: its ID token goes to the server
 * (auth.signInWithGoogleNative), which checks it. `link` as for Apple. Answers null wherever the sheet cannot be
 * used (not Android, the Schalter is off, the backend has no client id, no Play services, Google refused, offline):
 * the button then opens the browser flow, as it always did.
 */
function useNativeGoogle(link: boolean) {
  const on = useFlag('googleSheet');
  const start = useMutation(api.auth.startGoogleNative);
  const signIn = useMutation(api.auth.signInWithGoogleNative);
  const refreshKeys = useAction(api.auth.refreshGoogleKeys);
  const { setSession } = useAuthActions();
  return async (): Promise<boolean | null> => {
    if (!on || !googleSheet) return null;
    // A fresh nonce for the token, and the client it is issued for. A backend from before 1.45 has no such function.
    const flow = await start({}).catch(() => null);
    if (!flow) return null;
    const idToken = await googleSheet(flow.clientId, flow.nonce);
    if (idToken === 'cancelled') return true; // closed the sheet: not an error
    if (!idToken) return null;
    return redeem(signIn, refreshKeys, { idToken, ...(link && { link }) }, setSession);
  };
}

const marks = { apple: require('@/assets/images/brand/apple.png'), google: require('@/assets/images/brand/google-g.png') };
// Google's own four-colour G on every platform, as its sign-in branding rules ask (a vector, crisp at every density).
const googleG = require('@/assets/images/brand/google-g-colour.svg');

type Scheme = 'light' | 'dark';

/**
 * Apple's and Google's button colours (theme `providerButton`) and wording. Apple's mark is one colour, tinted to the
 * text. `scheme` pins the button on a fixed surface (the flamingo vote page is always light).
 */
function ProviderButton({ provider, scheme, onPress }: { provider: 'apple' | 'google'; scheme?: Scheme; onPress: () => void }) {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  // Pinned: the plain values. The web's own are CSS variables that follow the system whatever is asked.
  const c = scheme ? providerFixed[provider][scheme] : providerButton[provider][system];
  const colour = provider === 'google' ? googleG : null;
  return (
    <Touchable
      accessibilityRole="button"
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{
        minHeight: control.lg,
        paddingHorizontal: space.xl,
        gap: space.sm,
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.bg,
      }}>
      {/* The mark in a fixed slot at the start, so stacked buttons line their marks up; an empty slot of its width at
          the end keeps the words centred. In the row, not laid over it: an absolute mark did not show on iOS. */}
      <Image source={colour ?? marks[provider]} tintColor={colour ? undefined : c.fg} contentFit="contain" style={{ width: iconSize.body, height: iconSize.body }} accessible={false} />
      <ThemedText variant="headline" style={{ flex: 1, textAlign: 'center', color: c.fg }}>
        {t(`auth.${provider}`)}
      </ThemedText>
      <View style={{ width: iconSize.body }} />
    </Touchable>
  );
}

/**
 * One tap to Apple or Google. iOS: Apple first (App Store rule 4.8: at least as prominent as Google).
 * Android: Google only (the rule doesn't apply there), in the system's account sheet where it can, else the browser.
 * Web: both, since iPhones open the vote page too.
 * @use The Apple and Google buttons where the surface has its own layout around them: the welcome poster, the sign-in nudge sheet (`reserve`), the web vote page's offer card.
 * @not A plain "sign in here" block on a page (`SignIn`, which adds the email link). An Apple or Google button built in a screen: order and prominence are a store rule.
 * @limit It brings its own error line, haptic and legal note: callers add none. `scheme` on a surface that stays light or dark. `link` only on Konto's "Konto & Daten" page.
 */
export function ProviderButtons({
  onStart,
  reserve,
  scheme,
  more,
  link,
}: {
  onStart?: () => void;
  /** In a sheet, which the OS sizes: the error line keeps its room. */
  reserve?: boolean;
  /** On a surface that stays light or dark whatever the system says. */
  scheme?: Scheme;
  /** A further way in (the email link), under the buttons and above the legal note: the fine print comes last. */
  more?: ReactNode;
  /**
   * Konto → "Konto & Daten": these providers are added to the signed-in account instead of signing in (docs/tech/AUTH.md
   * "Linking"). Only the ones named show, and no legal note: the account agreed when it was made.
   */
  link?: readonly Provider[];
} = {}) {
  // Same flow, other functions: they note which account asked, and add the provider account to it.
  const apple = useSignInWithApple(link ? { startSignInWithApple: api.auth.startLinkWithApple, completeSignInWithApple: api.auth.linkWithApple } : api.auth);
  const google = useSignInWithGoogle(link ? { startSignInWithGoogle: api.auth.startLinkWithGoogle, completeSignInWithGoogle: api.auth.linkWithGoogle } : api.auth);
  const { flowError } = useOauth();
  const [error, setError] = useState<string>();
  const appleNative = useNativeApple(!!link);
  const googleNative = useNativeGoogle(!!link);
  // One flow at a time: a second tap while the first sheet or browser opens would start a second sign-in.
  const busy = useRef(false);
  const run = async (go: () => Promise<boolean>) => {
    if (busy.current) return;
    busy.current = true;
    onStart?.();
    setError(undefined);
    const ok = await go().catch((e: unknown) => e);
    busy.current = false;
    if (ok !== true) {
      haptic.error();
      setError(providerError(ok));
    }
  };
  // Web finishes on the page it returns to, so its failure arrives as the flow error.
  const flowText = flowError && providerError(flowError.error === 'OTHER_ERROR' ? flowError.cause : undefined);
  const os = process.env.EXPO_OS;
  const shown = (provider: Provider) => !link || link.includes(provider);
  const appleButton = os === 'android' || !shown('apple') ? null : <ProviderButton key="apple" provider="apple" scheme={scheme} onPress={() => run(nativeApple ? appleNative : () => oauth(apple.signIn as Start, apple.signIn as unknown as Finish))} />;
  const googleButton = !shown('google') ? null : <ProviderButton key="google" provider="google" scheme={scheme} onPress={() => run(async () => (await googleNative()) ?? oauth(google.signIn as Start, google.signIn as unknown as Finish))} />;
  return (
    <View style={{ gap: space.md }}>
      <StatusLine text={error ?? flowText ?? undefined} error reserve={reserve} />
      {/* On a page the buttons glide down when the line appears. */}
      <Animated.View layout={slide} style={{ gap: space.md }}>
        {os === 'ios' ? [appleButton, googleButton] : [googleButton, appleButton]}
        {more}
        {link ? null : <LegalNote note="signIn" />}
      </Animated.View>
    </View>
  );
}

const GAINS = [
  ['calendar', 'konto.guestKeep'],
  ['bell', 'konto.guestHear'],
  ['deal', 'konto.guestDeals'],
] as const;
/**
 * What an account gets you, as three light lines with an icon each: plans first, deals last (owner, 2026-12-13,
 * mock-up `mockups/konto-head-5.html`). Lighter than rows and buttons: these are reasons, nothing to press.
 * @use Under "Bist du mitda?" on a poster surface: Konto's stage signed out, the sign-in poster.
 * @not Steps or features of the app (`StoryCard` rows). Rows that lead somewhere (`ListRow`).
 * @limit Poster surfaces only; `fg` and `muted` are that surface's colours. The three reasons are fixed: one argument, said the same way everywhere.
 */
export function Gains({ fg, muted }: { fg: ColorValue; muted: ColorValue }) {
  return (
    <View style={{ gap: space.sm }}>
      {GAINS.map(([icon, text]) => (
        <View key={icon} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon name={icon} color={fg} />
          <ThemedText variant="subhead" style={{ flex: 1, color: muted }}>
            {t(text)}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

/**
 * The third way in, as one centred sentence that is one tap target: "oder mit E-Mail, ohne Passwort". The underlined
 * words say where it goes; they are full strength, since grey on a poster reads as switched off.
 * @use `ProviderButtons`' `more` on a brand surface: Konto's stage, the sign-in poster's base.
 * @not The mail link of the shared sign-in card (`SignIn` brings its own). Any other text link (`Button` `plain`).
 * @limit Only under the provider buttons. `fg` and `muted` are the surface's colours.
 */
export function MailWay({ fg, muted, onPress }: { fg: ColorValue; muted: ColorValue; onPress: () => void }) {
  return (
    <Touchable accessibilityRole="button" onPress={onPress} style={{ minHeight: control.md, alignItems: 'center', justifyContent: 'center' }}>
      <ThemedText variant="subhead" style={{ color: muted, textAlign: 'center' }}>
        {t('konto.guestMailPre')}
        <ThemedText variant="label" style={{ color: fg, textDecorationLine: 'underline' }}>
          {t('konto.guestMail')}
        </ThemedText>
        {t('konto.guestMailPost')}
      </ThemedText>
    </Touchable>
  );
}

/**
 * The capsule text field of the brand posters (setup name, magic-link email), in the poster's colours.
 * @use A text input on a `Poster` screen: the name in setup, the email and the code on the sign-in poster.
 * @not A form line on a page or in a sheet (`Field`). The search field (`SearchField`). Anywhere off a poster: its colours come from `usePoster()`.
 * @limit Poster surfaces only. Height `control.lg`. Give it an `aria-label`.
 */
export function BrandInput(props: Omit<TextInputProps, 'style' | 'placeholderTextColor'>) {
  const p = usePoster();
  const brand = useBrand();
  return (
    <TextInput
      // Well under the text's strength (`muted` is 72 %+): a placeholder must never read as a typed address.
      placeholderTextColor={withAlpha(p.fg, 0.4)}
      // Android draws its own teal cursor and handles otherwise; iOS takes the app's tint.
      {...(process.env.EXPO_OS === 'android' && { cursorColor: brand.accent, selectionHandleColor: brand.accent, selectionColor: withAlpha(brand.accent, 0.25) })}
      {...props}
      style={[type.title, { minHeight: control.lg, paddingHorizontal: space.lg, borderRadius: radius.full, backgroundColor: p.card, color: p.fg }]}
    />
  );
}

/** Redeems a link code right here, exactly as the link's landing page would. Mounted once per code. */
function LinkSignIn({ emailCode, onDone }: { emailCode: string; onDone: (ok: boolean) => void }) {
  const { status } = useSignInWithEmailMagicLink(api.auth, { emailCode });
  useEffect(() => {
    if (status !== 'loading') onDone(status === 'complete');
  }, [status, onDone]);
  return null;
}

/** Why the mail with the code did not arrive, once we know; undefined while all is well (convex/email.ts `codeLost`). */
export function useLostCode(email: string | undefined) {
  const lost = useQuery(api.email.codeLost, email ? { email } : 'skip');
  return lost ? { title: t(`auth.lost.${lost}Title`), text: t(`auth.lost.${lost}`) } : undefined;
}

/**
 * The typed alternative to the emailed link (docs/tech/AUTH.md "Email code"): the code from the same email turns into
 * that link's code, then signs in in place. SetupGate takes over once signed in, as after Apple or Google.
 * @use Under "check your inbox", wherever a sign-in mail was just sent to `email`: the sign-in poster, the web vote page's offer.
 * @not Before a mail was sent. A code that is not the sign-in mail's.
 * @limit Its field is a `BrandInput`: a poster or the flamingo vote page. It brings its own error line and haptics.
 */
export function CodeEntry({ email }: { email: string }) {
  const redeem = useMutation(api.email.redeemCode);
  const [code, setCode] = useState('');
  const [token, setToken] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const fail = (message: string) => {
    haptic.error();
    setBusy(false);
    setError(message);
  };
  const submit = async () => {
    if (busy) return;
    haptic.tap();
    setError(undefined);
    setBusy(true);
    const r = await redeem({ email, code }).catch(() => null);
    if (r && 'token' in r) return setToken(r.token); // stays busy until LinkSignIn is done
    if (!r) return fail(t('auth.errorGeneric'));
    fail(r.error === 'wrong' ? t('auth.codeWrong') : r.error === 'tooMany' ? t('auth.codeTooMany') : t('auth.codeExpired'));
  };
  // Stable, so LinkSignIn reports once.
  const done = useCallback((ok: boolean) => {
    setToken(undefined);
    if (ok) return haptic.success();
    haptic.error();
    setBusy(false);
    setError(t('auth.codeExpired'));
  }, []);

  return (
    <View style={{ gap: space.md }}>
      <BrandInput
        value={code}
        onChangeText={setCode}
        placeholder="123456"
        aria-label={t('auth.code')}
        // Not number-pad: it has no return key, so iOS floats its own glass "Done" over it.
        keyboardType="numbers-and-punctuation"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <StatusLine text={error} error />
      <Animated.View layout={slide}>
        <Button icon="account" label={t('auth.codeSubmit')} busy={busy} onPress={submit} style={{ minHeight: control.lg }} />
      </Animated.View>
      {token ? <LinkSignIn key={token} emailCode={token} onDone={done} /> : null}
    </View>
  );
}

/**
 * The magic-link view of the sign-in poster (/welcome?email=1). Form: one field and one button at the top, so the
 * keyboard can never cover them. Sent: "check your inbox" and the code field at the top (same reason), the other actions at
 * the bottom, like the poster.
 * @use Inside the welcome poster (`screens/welcome`) when it is opened with `?email=1`: the poster passes its colours and what Back does.
 * @not Anywhere else. To offer the email link from a page, use `SignIn`: its text link opens this view. An email field for something other than sign-in (`Field`).
 * @limit Poster surface only. It owns its haptics and its error line.
 */
export function EmailSignIn({ fg, muted, card, onBack }: { fg: string; muted: string; card: string; onBack: () => void }) {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState<string>();

  const typo = useMailTypo(email, setEmail);
  const lost = useLostCode(sentTo);
  const send = async () => {
    if (typo.held()) return;
    haptic.tap();
    setError(undefined);
    const r = await sendMagicLink({ email: email.trim() });
    if (r.success) {
      haptic.success();
      setSentTo(email.trim());
    } else {
      haptic.error();
      setError(magicLinkError(r.userError));
    }
  };
  const back = (
    <Button
      variant="plain"
      color={fg}
      label={t('auth.back')}
      style={{ alignSelf: 'center' }}
      onPress={() => {
        haptic.tap();
        onBack();
      }}
    />
  );

  if (sentTo) {
    // The address stands out inside the sentence.
    const [before, after] = t('auth.sent', { email: '\u0000' }).split('\u0000');
    return (
      <>
        <Animated.View entering={sprung(FadeInDown)} accessibilityLiveRegion="polite" style={{ flex: 1, gap: space.lg }}>
          <View
            style={{
              width: iconSize.art * 2.5,
              height: iconSize.art * 2.5,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.full,
              backgroundColor: card,
              transform: [{ rotate: stickerTilt[0] }],
            }}>
            <Icon name="mail" size="art" color={fg} />
          </View>
          <Swap id={lost?.title ?? 'sent'}>
            <ThemedText variant="poster" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: fg }}>
              {lost?.title ?? t('auth.sentTitle')}
            </ThemedText>
          </Swap>
          {/* No code will come: why, and nothing to type it into. The way on is the button below. */}
          <Swap id={lost ? 'lost' : 'sent'} style={{ gap: space.lg }}>
            {lost ? (
              <ThemedText style={{ color: fg }}>{lost.text}</ThemedText>
            ) : (
              <>
                <ThemedText style={{ color: muted }}>
                  {before}
                  {/* design-ok: the address stands out as a bold span inside the sentence */}
                  <Text style={{ color: fg, ...textFont(600) }}>{sentTo}</Text>
                  {after}
                </ThemedText>
                <ThemedText variant="subhead" style={{ color: muted }}>
                  {t('auth.sentSpam')}
                </ThemedText>
                <CodeEntry email={sentTo} />
              </>
            )}
          </Swap>
        </Animated.View>
        <View style={{ gap: space.md }}>
          <Button
            variant={lost ? 'filled' : 'tonal'}
            icon="mail"
            label={t('auth.otherEmail')}
            onPress={() => {
              haptic.tap();
              setSentTo(undefined);
            }}
          />
          {back}
        </View>
      </>
    );
  }
  return (
    <>
      <View style={{ gap: space.md }}>
        <ThemedText variant="poster" accessibilityRole="header" style={{ color: fg }}>
          {t('auth.emailTitle')}
        </ThemedText>
        <ThemedText style={{ color: muted }}>{t('auth.emailBody')}</ThemedText>
        <BrandInput
          value={email}
          onChangeText={setEmail}
          placeholder={t('auth.emailPlaceholder')}
          aria-label={t('auth.email')}
          autoComplete="email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="send"
          onSubmitEditing={send}
        />
        <MailTypo typo={typo} color={fg} />
        <StatusLine text={error} error />
        {/* An error line makes room above: what follows glides down instead of jumping. */}
        <Animated.View layout={slide} style={{ gap: space.md }}>
          {/* As tall as the field above it (brand-screen buttons are `lg`). */}
          <Button icon="mail" label={t('auth.sendLink')} busy={pending} onPress={send} style={{ minHeight: control.lg }} />
          <LegalNote note="signIn" style={{ color: muted }} />
        </Animated.View>
      </View>
      <Animated.View layout={slide}>{back}</Animated.View>
    </>
  );
}

/** Apple + Google, then the email link as a text button that opens its own screen, above the legal note. On a poster surface. */
function PosterSignIn() {
  const router = useRouter();
  const pathname = usePathname();
  const p = usePoster();
  return (
    <ProviderButtons
      more={
        // A real third way in: full strength in the poster's ink. The accent does not read on flamingo, and grey read as disabled.
        <Button
          variant="plain"
          color={p.fg}
          label={t('auth.emailToggle')}
          style={{ alignSelf: 'center' }}
          onPress={() => {
            haptic.tap();
            // Web: the emailed link opens a fresh page; `ResumeInvite` leads back here.
            if (process.env.EXPO_OS === 'web') savePendingInvite(pathname);
            router.push('/welcome?email=1' as Href);
          }}
        />
      }
    />
  );
}

/**
 * The sign-in as the brand poster card, the same on every page (owner, 2026-12-08): the hand, a title, the line that
 * says what the account gets you, Apple + Google, the email link.
 * @use The sign-in block on a page that needs an account to go on: an invite, the crew link, a round page, /crew and /following, the dashboard signed out. `intro` says what signing in gets you ("Melde dich an, um …").
 * @not Konto signed out (its own head, `Guest` in `screens/account`). An action that needs an account (`useGate`). The welcome poster or the nudge sheet (`ProviderButtons`). A soft invitation to guests on a public page (`SignUpPrompt`). A wall in front of content guests may see. A sign-in card hand-built from `PosterCard`.
 * @limit One per screen. It brings its own surface, error line, haptics and legal note. After sign-in `SetupGate` moves on: the screen does not navigate.
 */
export function SignIn({ title = t('welcome.title'), intro }: { title?: string; intro?: string }) {
  const p = usePoster();
  return (
    <PosterCard>
      <WavingHand size={markSize.xl} wave={1} />
      <ThemedText variant="display" accessibilityRole="header" aria-level={2} style={{ color: p.fg }}>
        {title}
      </ThemedText>
      {intro ? <ThemedText style={{ color: p.muted }}>{intro}</ThemedText> : null}
      <PosterSignIn />
    </PosterCard>
  );
}

/**
 * Soft sign-up prompt for guests on the public pages (vote, list; SHARING.md, SOCIAL.md "Sign-ups"): concrete benefits,
 * never a wall. Without `onPress` the button opens the sign-in right here (web has no sheets).
 * @use The sign-up invitation to a guest on a public page, under the content they came for: a shared list today. `rows` are the concrete benefits.
 * @not A page that needs an account (`SignIn`, or `ScreenMessage` with the sign-in). The web vote page's offer (`NextStep`). A second story card on the same screen.
 * @limit It is a `StoryCard` (poster surface): below the content, never in front of it.
 */
export function SignUpPrompt({ title, rows, cta, onPress }: { title: string; rows: readonly StoryRow[]; cta: string; onPress?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    // The story card: a friend cheering, what an account gets you, one button.
    <StoryCard crew={['smiling', 'cheering']} title={title} rows={rows}>
      {/* The button gives way to the sign-in in place, cross-faded. */}
      <Swap id={open ? 'open' : 'cta'}>{open ? <PosterSignIn /> : <Button icon="account" label={cta} onPress={onPress ?? (() => setOpen(true))} />}</Swap>
    </StoryCard>
  );
}
