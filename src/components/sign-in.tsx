import { useSignInWithApple } from '@convex-dev/auth/methods/apple/react';
import { useAuthActions } from '@convex-dev/auth/react';
import { useSendEmailMagicLink, useSignInWithEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react';
import { useSignInWithGoogle } from '@convex-dev/auth/methods/google/react';
import { useOauth, type OauthStartResult } from '@convex-dev/auth/methods/oauth/react';
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useRouter, type Href } from 'expo-router';
import { openAuthSessionAsync } from 'expo-web-browser';
import { useAction, useMutation } from 'convex/react';
import { useCallback, useEffect, useState } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LegalNote } from '@/components/legal';
import { slide, sprung, Swap } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { StoryCard, type StoryRow } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { control, iconSize, providerButton, radius, space, stickerTilt, type, useBrand, usePoster, withAlpha } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { magicLinkError } from '@/utils/magic-link';
import { isBanned } from '@/utils/manage-error';
import { appAuthReturnUrl } from '@/utils/site';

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
  // A banned Apple/Google account (users.createUser): thrown, so the buttons say why.
  if (done.status === 'error' && isBanned(done.userError.cause)) throw done.userError.cause;
  return done.status === 'complete';
}

// iOS builds: Apple's own sheet, no website. Expo Go's tokens are for Expo's app, which the server refuses: browser there.
const nativeApple = process.env.EXPO_OS === 'ios' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

/** Sign in with Apple's native sheet: its identity token goes to the server (auth.signInWithAppleNative), which checks it. */
function useNativeApple() {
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
    const args = { identityToken: cred.identityToken, name };
    let r = await signIn(args);
    if (r.status === 'error' && r.userError.error === 'KEYS') {
      await refreshKeys();
      r = await signIn(args);
    }
    if (r.status !== 'complete') return false;
    await setSession(r.tokens as unknown as Parameters<typeof setSession>[0]);
    return true;
  };
}

const marks = { apple: require('@/assets/images/brand/apple.png'), google: require('@/assets/images/brand/google-g.png') };
// Google's own four-colour G, as its sign-in branding rules ask (a vector, crisp at every density). iOS keeps the one-colour mark for now (BRAND.md "Open").
const googleG = process.env.EXPO_OS === 'ios' ? null : require('@/assets/images/brand/google-g-colour.svg');

type Scheme = 'light' | 'dark';

/**
 * Apple's and Google's button colours (theme `providerButton`) and wording. Apple's mark is one colour, tinted to the
 * text. `scheme` pins the button on a fixed surface (the flamingo vote page is always light).
 */
function ProviderButton({ provider, scheme, onPress }: { provider: 'apple' | 'google'; scheme?: Scheme; onPress: () => void }) {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = providerButton[provider][scheme ?? system];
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
        flexDirection: 'row',
        gap: space.sm,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.bg,
      }}>
      <Image source={colour ?? marks[provider]} tintColor={colour ? undefined : c.fg} style={{ width: iconSize.body, height: iconSize.body }} accessible={false} />
      <ThemedText variant="headline" style={{ color: c.fg }}>
        {t(`auth.${provider}`)}
      </ThemedText>
    </Touchable>
  );
}

/**
 * One tap to Apple or Google. iOS: Apple first (App Store rule 4.8: at least as prominent as Google).
 * Android: Google only (the rule doesn't apply there). Web: both, since iPhones open the vote page too.
 */
export function ProviderButtons({
  onStart,
  reserve,
  scheme,
}: {
  onStart?: () => void;
  /** In a sheet, which the OS sizes: the error line keeps its room. */
  reserve?: boolean;
  /** On a surface that stays light or dark whatever the system says. */
  scheme?: Scheme;
} = {}) {
  const apple = useSignInWithApple(api.auth);
  const google = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const [error, setError] = useState<string>();
  const appleNative = useNativeApple();
  const run = async (go: () => Promise<boolean>) => {
    onStart?.();
    setError(undefined);
    const ok = await go().catch((e: unknown) => e);
    if (ok !== true) {
      haptic.error();
      setError(isBanned(ok) ? t('auth.errorBanned') : t('auth.errorGeneric'));
    }
  };
  // Web finishes on the page it returns to, so its failure arrives as the flow error.
  const flowText = flowError && (flowError.error === 'OTHER_ERROR' && isBanned(flowError.cause) ? t('auth.errorBanned') : t('auth.errorGeneric'));
  const os = process.env.EXPO_OS;
  const appleButton = os === 'android' ? null : <ProviderButton key="apple" provider="apple" scheme={scheme} onPress={() => run(nativeApple ? appleNative : () => oauth(apple.signIn as Start, apple.signIn as unknown as Finish))} />;
  const googleButton = <ProviderButton key="google" provider="google" scheme={scheme} onPress={() => run(() => oauth(google.signIn as Start, google.signIn as unknown as Finish))} />;
  return (
    <View style={{ gap: space.md }}>
      <StatusLine text={error ?? flowText ?? undefined} error reserve={reserve} />
      {/* On a page the buttons glide down when the line appears. */}
      <Animated.View layout={slide} style={{ gap: space.md }}>
        {os === 'ios' ? [appleButton, googleButton] : [googleButton, appleButton]}
        <LegalNote note="signIn" />
      </Animated.View>
    </View>
  );
}

/** The capsule text field of the brand posters (setup name, magic-link email), in the poster's colours. */
export function BrandInput(props: Omit<TextInputProps, 'style' | 'placeholderTextColor'>) {
  const p = usePoster();
  const brand = useBrand();
  return (
    <TextInput
      placeholderTextColor={p.muted}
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

/**
 * The typed alternative to the emailed link (docs/tech/AUTH.md "Email code"): the code from the same email turns into
 * that link's code, then signs in in place. SetupGate takes over once signed in, as after Apple or Google.
 */
function CodeEntry({ email }: { email: string }) {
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
        <Button icon="account" label={t('auth.codeSubmit')} busy={busy} onPress={submit} />
      </Animated.View>
      {token ? <LinkSignIn key={token} emailCode={token} onDone={done} /> : null}
    </View>
  );
}

/**
 * The magic-link view of the sign-in poster (/welcome?email=1). Form: one field and one button at the top, so the
 * keyboard can never cover them. Sent: "check your inbox" and the code field at the top (same reason), the other actions at
 * the bottom, like the poster.
 */
export function EmailSignIn({ fg, muted, card, onBack }: { fg: string; muted: string; card: string; onBack: () => void }) {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState<string>();

  const send = async () => {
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
      tone="secondaryLabel"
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
          <ThemedText variant="poster" accessibilityRole="header" style={{ color: fg }}>
            {t('auth.sentTitle')}
          </ThemedText>
          <ThemedText style={{ color: muted }}>
            {before}
            <Text style={{ color: fg, fontWeight: '600' }}>{sentTo}</Text>
            {after}
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: muted }}>
            {t('auth.sentSpam')}
          </ThemedText>
          <CodeEntry email={sentTo} />
        </Animated.View>
        <View style={{ gap: space.md }}>
          <Button
            variant="tonal"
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
        <StatusLine text={error} error />
        {/* An error line makes room above: what follows glides down instead of jumping. */}
        <Animated.View layout={slide} style={{ gap: space.md }}>
          <Button icon="mail" label={t('auth.sendLink')} busy={pending} onPress={send} />
          <LegalNote note="signIn" style={{ color: muted }} />
        </Animated.View>
      </View>
      <Animated.View layout={slide}>{back}</Animated.View>
    </>
  );
}

/** Apple + Google up front; the email link is a grey text link that opens its own screen. */
export function SignIn({ intro }: { intro?: string }) {
  const router = useRouter();
  return (
    <View style={{ gap: space.md }}>
      {intro ? <ThemedText tone="secondaryLabel">{intro}</ThemedText> : null}
      <ProviderButtons />
      <Button
        variant="plain"
        tone="secondaryLabel"
        label={t('auth.emailToggle')}
        style={{ alignSelf: 'center' }}
        onPress={() => {
          haptic.tap();
          router.push('/welcome?email=1' as Href);
        }}
      />
    </View>
  );
}

/**
 * Soft sign-up prompt for guests on the public pages (vote, list; SHARING.md, SOCIAL.md "Sign-ups"): concrete benefits,
 * never a wall. Without `onPress` the button opens the sign-in right here (web has no sheets).
 */
export function SignUpPrompt({ title, rows, cta, onPress }: { title: string; rows: readonly StoryRow[]; cta: string; onPress?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    // The story card: a friend cheering, what an account gets you, one button.
    <StoryCard crew={['smiling', 'cheering']} title={title} rows={rows}>
      {/* The button gives way to the sign-in in place, cross-faded. */}
      <Swap id={open ? 'open' : 'cta'}>{open ? <SignIn /> : <Button icon="account" label={cta} onPress={onPress ?? (() => setOpen(true))} />}</Swap>
    </StoryCard>
  );
}
