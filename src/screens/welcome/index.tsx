import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Poster } from '@/components/poster';
import { EmailSignIn, ProviderButtons } from '@/components/sign-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { WavingHand } from '@/components/waving-hand';
import { radius, space, touchTarget, usePoster } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

/**
 * Full-screen sign-in (/welcome): the loud brand poster with Apple + Google. The email link is its own view
 * (/welcome?email=1): only the field and one button, at the top, so no keyboard covers them and nothing competes.
 * SetupGate (root layout) takes over once signed in: to setup the first time, else back.
 */
export function Welcome({ emailOpen }: { emailOpen: boolean }) {
  const router = useRouter();
  const p = usePoster();
  const [email, setEmail] = useState(emailOpen);
  return (
    <Poster>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BrandMark kind="wordmark" scheme={useColorScheme() === 'dark' ? 'dark' : 'light'} />
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t('welcome.close')}
          onPress={() => {
            haptic.tap();
            router.back();
          }}
          style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: p.card }}>
          <Icon name="close" size="inline" color={p.fg} />
        </Touchable>
      </View>

      {email ? (
        <EmailSignIn fg={p.fg} muted={p.muted} card={p.card} onBack={() => setEmail(false)} />
      ) : (
        <>
          <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
            <WavingHand size={112} wave={1} />
            <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg }}>
              {t('welcome.title')}
            </ThemedText>
            <ThemedText style={{ color: p.muted }}>{t('welcome.body')}</ThemedText>
          </View>
          <View style={{ gap: space.md }}>
            <ProviderButtons />
            <Button
              variant="plain"
              tone="secondaryLabel"
              label={t('auth.emailToggle')}
              style={{ alignSelf: 'center' }}
              onPress={() => {
                haptic.tap();
                setEmail(true);
              }}
            />
          </View>
        </>
      )}
    </Poster>
  );
}
