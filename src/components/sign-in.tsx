import { useSignInWithApple } from '@convex-dev/auth/methods/apple/react';
import { useSendEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/react';
import { useSignInWithGoogle } from '@convex-dev/auth/methods/google/react';
import { useOauth, type OauthStartResult } from '@convex-dev/auth/methods/oauth/react';
import { openAuthSessionAsync } from 'expo-web-browser';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space, touchTarget, type } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { publicUrl } from '@/utils/share';

type Start = (options?: { redirectTo?: string }) => Promise<OauthStartResult>;
type Finish = (options: { code: string }) => Promise<{ status: 'complete' } | { status: 'error' }>;

/**
 * Native OAuth: the library only returns to http(s) origins, so the provider sends the browser to
 * <web>/auth/app, which hands the code to mitda://auth/app; the in-app browser session catches that.
 * Web: the library navigates itself and finishes on return (ambient callback in ConvexAuthProvider).
 */
async function oauth(start: Start, finish: Finish): Promise<boolean> {
  if (process.env.EXPO_OS === 'web') {
    const r = await start();
    return r.status === 'redirect';
  }
  const r = await start({ redirectTo: publicUrl('/auth/app') });
  if (r.status !== 'redirect') return false;
  const result = await openAuthSessionAsync(r.redirect.toString(), 'mitda://auth/app');
  if (result.type !== 'success') return true; // user closed the sheet: not an error
  const code = new URL(result.url).searchParams.get('convexAuthCode');
  return code ? (await finish({ code })).status === 'complete' : false;
}

/** Email magic link + Sign in with Apple + Google. One form for sign-up and sign-in. */
export function SignIn({ intro }: { intro?: string }) {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  const apple = useSignInWithApple(api.auth);
  const google = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState<string>();

  const send = async () => {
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
  const run = async (start: Start, finish: Finish) => {
    setError(undefined);
    const ok = await oauth(start, finish).catch(() => false);
    if (!ok) {
      haptic.error();
      setError(t('auth.errorGeneric'));
    }
  };

  if (sentTo) {
    return (
      <View style={{ gap: space.sm }} accessibilityLiveRegion="polite">
        <ThemedText variant="headline">{t('auth.sentTitle')}</ThemedText>
        <ThemedText tone="secondaryLabel">{t('auth.sent', { email: sentTo })}</ThemedText>
        <Button variant="plain" label={t('auth.otherEmail')} onPress={() => setSentTo(undefined)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
      </View>
    );
  }

  return (
    <View style={{ gap: space.md }}>
      {intro ? <ThemedText tone="secondaryLabel">{intro}</ThemedText> : null}
      <Button variant="tonal" icon="apple" label={t('auth.apple')} onPress={() => run(apple.signIn as Start, apple.signIn as unknown as Finish)} />
      <Button variant="tonal" icon="google" label={t('auth.google')} onPress={() => run(google.signIn as Start, google.signIn as unknown as Finish)} />
      <ThemedText variant="caption" tone="secondaryLabel" style={{ textAlign: 'center' }}>
        {t('auth.or')}
      </ThemedText>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder={t('auth.emailPlaceholder')}
        placeholderTextColor={colors.tertiaryLabel}
        aria-label={t('auth.email')}
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="send"
        onSubmitEditing={send}
        style={[
          type.body,
          { minHeight: touchTarget, paddingHorizontal: space.lg, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.fill, color: colors.label },
        ]}
      />
      <Button icon="mail" label={pending ? t('auth.sending') : t('auth.sendLink')} onPress={send} />
      {error || flowError ? (
        <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
          {error ?? t('auth.errorGeneric')}
        </ThemedText>
      ) : null}
      <ThemedText variant="caption" tone="secondaryLabel">
        {t('auth.privacy')}
      </ThemedText>
    </View>
  );
}
