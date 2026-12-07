import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Poster } from '@/components/poster';
import { EmailSignIn, ProviderButtons } from '@/components/sign-in';
import { ThemedText } from '@/components/themed-text';
import { WavingHand } from '@/components/waving-hand';
import { markSize, space, usePoster } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import type { NudgeTrigger } from '@/utils/nudge';

/**
 * Full-screen sign-in (/welcome): the loud brand poster with Apple + Google. The email link is its own view
 * (/welcome?email=1): only the field and one button, at the top, so no keyboard covers them and nothing competes.
 * SetupGate (root layout) takes over once signed in: to setup the first time, else back.
 * `from` (/welcome?from=follow&name=Weltecho): opened by an action that needs an account, so the line under the title
 * says what it was and what the account gets you; `name` is what was tapped. Without `from`: the general line.
 */
export function Welcome({ emailOpen, from, name }: { emailOpen: boolean; from?: NudgeTrigger; name?: string }) {
  const router = useRouter();
  const p = usePoster();
  const [email, setEmail] = useState(emailOpen);
  const reason = !from
    ? t('welcome.body')
    : name && from === 'follow'
      ? t('welcome.followName', { name })
      : name && from === 'save'
        ? t('welcome.saveName', { name })
        : t(`nudge.${from}.${process.env.EXPO_OS === 'web' ? 'bodyWeb' : 'body'}`, { defaultValue: t(`nudge.${from}.body`) });
  return (
    <Poster>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BrandMark kind="wordmark" scheme={useColorScheme() === 'dark' ? 'dark' : 'light'} />
        <IconButton icon="close" label={t('common.close')} onPress={() => router.back()} color={p.fg} background={p.card} />
      </View>

      {email ? (
        <EmailSignIn fg={p.fg} muted={p.muted} card={p.card} onBack={() => setEmail(false)} />
      ) : (
        <>
          <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
            <WavingHand size={markSize.wordmark} wave={1} />
            <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg }}>
              {t('welcome.title')}
            </ThemedText>
            <ThemedText style={{ color: p.muted }}>{reason}</ThemedText>
          </View>
          <ProviderButtons
            more={
              <Button
                variant="plain"
                // Full strength: grey on the poster read as switched off, and it is the only way in without Apple or Google.
                color={p.fg}
                label={t('auth.emailToggle')}
                style={{ alignSelf: 'center' }}
                onPress={() => {
                  haptic.tap();
                  setEmail(true);
                }}
              />
            }
          />
        </>
      )}
    </Poster>
  );
}
