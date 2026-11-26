import { useSignInWithApple } from '@convex-dev/auth/methods/apple/react';
import { useSendEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react';
import { useSignInWithGoogle } from '@convex-dev/auth/methods/google/react';
import { useOauth, type OauthStartResult } from '@convex-dev/auth/methods/oauth/react';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useRouter, type Href } from 'expo-router';
import { openAuthSessionAsync } from 'expo-web-browser';
import { useState } from 'react';
import { Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { LegalNote } from '@/components/legal';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, duration, ease, iconSize, providerButton, radius, space, stickerTilt, type, usePoster } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { appAuthReturnUrl } from '@/utils/site';

type Start = (options?: { redirectTo?: string }) => Promise<OauthStartResult>;
type Finish = (options: { code: string }) => Promise<{ status: 'complete' } | { status: 'error' }>;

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
  const result = await openAuthSessionAsync(r.redirect.toString(), to);
  if (result.type !== 'success') return true; // user closed the sheet: not an error
  const code = new URL(result.url).searchParams.get('convexAuthCode');
  return code ? (await finish({ code })).status === 'complete' : false;
}

const marks = { apple: require('@/assets/images/brand/apple.png'), google: require('@/assets/images/brand/google-g.png') };

/** Apple's and Google's button colours (theme `providerButton`) and wording; the marks are one colour, tinted to the text. */
function ProviderButton({ provider, onPress }: { provider: 'apple' | 'google'; onPress: () => void }) {
  const c = providerButton[provider][useColorScheme() === 'dark' ? 'dark' : 'light'];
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
      <Image source={marks[provider]} tintColor={c.fg} style={{ width: iconSize.body, height: iconSize.body }} accessible={false} />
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
export function ProviderButtons() {
  const apple = useSignInWithApple(api.auth);
  const google = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const [failed, setFailed] = useState(false);
  const run = async (signIn: unknown) => {
    setFailed(false);
    const ok = await oauth(signIn as Start, signIn as unknown as Finish).catch(() => false);
    if (!ok) {
      haptic.error();
      setFailed(true);
    }
  };
  const os = process.env.EXPO_OS;
  const appleButton = os === 'android' ? null : <ProviderButton key="apple" provider="apple" onPress={() => run(apple.signIn)} />;
  const googleButton = <ProviderButton key="google" provider="google" onPress={() => run(google.signIn)} />;
  return (
    <View style={{ gap: space.md }}>
      <StatusLine text={failed || flowError ? t('auth.errorGeneric') : undefined} error />
      {os === 'ios' ? [appleButton, googleButton] : [googleButton, appleButton]}
      <LegalNote note="signIn" />
    </View>
  );
}

/** The capsule text field of the brand posters (setup name, magic-link email), in the poster's colours. */
export function BrandInput(props: Omit<TextInputProps, 'style' | 'placeholderTextColor'>) {
  const p = usePoster();
  return (
    <TextInput
      placeholderTextColor={p.muted}
      {...props}
      style={[type.title, { minHeight: control.lg, paddingHorizontal: space.lg, borderRadius: radius.full, backgroundColor: p.card, color: p.fg }]}
    />
  );
}

/**
 * The magic-link view of the sign-in poster (/welcome?email=1). Form: one field and one button at the top, so the
 * keyboard can never cover them. Sent: a centred "check your inbox" with the actions at the bottom, like the poster.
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
      const code = r.userError.error;
      setError(code === 'RATE_LIMITED' ? t('auth.errorTooMany') : code === 'OTHER_ERROR' ? t('auth.errorGeneric') : t('auth.errorEmail'));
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
        <Animated.View entering={FadeInDown.duration(duration.enter).easing(ease.out)} accessibilityLiveRegion="polite" style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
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
        <Button icon="mail" label={t('auth.sendLink')} busy={pending} onPress={send} />
        <LegalNote note="signIn" style={{ color: muted }} />
      </View>
      {back}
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
 * `fonts`: the web vote page is a brand surface with its own body font (BRAND.md).
 */
export function SignUpPrompt({
  title,
  lines,
  cta,
  onPress,
  fonts,
}: {
  title: string;
  lines: string[];
  cta: string;
  onPress?: () => void;
  fonts?: { body?: TextStyle; bold?: TextStyle };
}) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <ThemedText variant="headline" accessibilityRole="header" style={fonts?.bold}>
        {title}
      </ThemedText>
      {lines.map((line) => (
        <View key={line} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          <Icon name="checked" size="inline" color={colors.secondaryLabel} />
          <ThemedText variant="subhead" style={[fonts?.body, { flex: 1 }]}>
            {line}
          </ThemedText>
        </View>
      ))}
      {open ? <SignIn /> : <Button variant="tonal" icon="account" label={cta} onPress={onPress ?? (() => setOpen(true))} />}
    </Card>
  );
}
