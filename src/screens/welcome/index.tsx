import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Poster, PosterBase } from '@/components/poster';
import { EmailSignIn, Gains, MailWay, ProviderButtons } from '@/components/sign-in';
import { BlobCrew } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { brandSurface, radius, space, usePoster } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { ICON } from '@/screens/nudge';
import { haptic } from '@/utils/haptics';
import type { NudgeTrigger } from '@/utils/nudge';

/**
 * Full-screen sign-in (/welcome; owner, 2026-12-17, mock-up `mockups/setup-rework.html`): the question, why, and the
 * ways in on the ink base. The same words as Konto's stage signed out: "Mit Konto geht mehr. Kostenlos." and the three
 * reasons, with the friends above the buttons. The email link is its own view (/welcome?email=1): only the field and one
 * button, at the top, so no keyboard covers them and nothing competes.
 * SetupGate (root layout) takes over once signed in: to setup the first time, else back.
 * `from` (/welcome?from=follow&name=Weltecho; the web's stand-in for the sign-in sheet): opened by an action that needs
 * an account. Then the line says what the account does for that action, and `name`, what was tapped, stands above the
 * buttons as the thing that is one step from theirs; the general reasons step aside for it.
 */
export function Welcome({ emailOpen, from, name }: { emailOpen: boolean; from?: NudgeTrigger; name?: string }) {
  const router = useRouter();
  const p = usePoster();
  const [email, setEmail] = useState(emailOpen);
  const almost = from ? t(`nudge.${from}.almost`, { defaultValue: '' }) : '';
  return (
    <Poster
      base={
        email ? undefined : (
          <PosterBase>
            <ProviderButtons
              scheme="dark"
              more={
                <MailWay
                  fg={brandSurface.flamingo}
                  muted={brandSurface.onInkMuted}
                  onPress={() => {
                    haptic.tap();
                    setEmail(true);
                  }}
                />
              }
            />
          </PosterBase>
        )
      }>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BrandMark kind="wordmark" scheme={useColorScheme() === 'dark' ? 'dark' : 'light'} />
        <IconButton icon="close" label={t('common.close')} onPress={() => router.back()} color={p.fg} background={p.card} />
      </View>

      {email ? (
        <EmailSignIn fg={p.fg} muted={p.muted} card={p.card} onBack={() => setEmail(false)} />
      ) : (
        <>
          <View style={{ gap: space.lg }}>
            <View style={{ gap: space.sm }}>
              <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg }}>
                {t('welcome.title')}
              </ThemedText>
              <ThemedText style={{ color: p.muted }}>
                {from ? t(`nudge.${from}.${process.env.EXPO_OS === 'web' ? 'bodyWeb' : 'body'}`, { defaultValue: t(`nudge.${from}.body`) }) : t('konto.guestSub')}
              </ThemedText>
            </View>
            {from && name ? null : <Gains fg={p.fg} muted={p.muted} />}
          </View>
          {/* What stands above the buttons: the thing they tapped, else the friends. Pushed down to the base. */}
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            {from && name ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: p.card }}>
                <Icon name={ICON[from]} color={p.fg} />
                <View style={{ flex: 1, gap: space.xxs }}>
                  <ThemedText variant="headline" numberOfLines={2} style={{ color: p.fg }}>
                    {name}
                  </ThemedText>
                  {almost ? (
                    <ThemedText variant="subhead" style={{ color: p.muted }}>
                      {almost}
                    </ThemedText>
                  ) : null}
                </View>
              </View>
            ) : (
              <BlobCrew crew={['smiling', 'cheering', 'calm']} />
            )}
          </View>
        </>
      )}
    </Poster>
  );
}
