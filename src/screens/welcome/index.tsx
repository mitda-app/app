import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AvatarStack } from '@/components/avatar-stack';
import { BrandMark } from '@/components/brand-mark';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Poster, PosterBase } from '@/components/poster';
import { EmailSignIn, MailWay, ProviderButtons } from '@/components/sign-in';
import { ThemedText } from '@/components/themed-text';
import { avatar, brandSurface, categoryColors, radius, shadow, space, stickerTilt, useBrand, usePoster } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { ICON } from '@/screens/nudge';
import { haptic } from '@/utils/haptics';
import type { NudgeTrigger } from '@/utils/nudge';

/**
 * Full-screen sign-in (/welcome; owner, 2026-12-17, mock-up `mockups/setup-rework.html`): the question, why, and the
 * ways in on the ink base. Konto's line signed out, "Mit Konto geht mehr. Kostenlos.", and its three reasons as three
 * things stuck on the poster (`Things`; owner, 2026-12-21, mock-up `mockups/setup-rework-3.html`). No friend here. The email link is its own view (/welcome?email=1): only the field and one
 * button, at the top, so no keyboard covers them and nothing competes.
 * SetupGate (root layout) takes over once signed in: to setup the first time, else back.
 * `from` (/welcome?from=follow&name=Weltecho; the web's stand-in for the sign-in sheet): opened by an action that needs
 * an account. Then the line says what the account does for that action, and `name`, what was tapped, stands above the
 * buttons as the thing that is one step from theirs; the general reasons step aside for it.
 */
/** Three made-up friends for the plan's picture: an orange, a green and a yellow bush, never two alike. */
const FRIENDS = ['Leon', 'Lena', 'Mia'];

/**
 * Why an account, as the three things themselves (Konto's reasons, in the same order): the plan with your people's
 * pictures, the bell, the deal in the deal's plum. Paper on the poster, slightly crooked, like the interest stickers:
 * things to read, nothing to press.
 */
function Things() {
  const p = usePoster();
  const brand = useBrand();
  const disc = (icon: 'bell' | 'deal', bg: string, fg: string) => (
    <View style={{ width: avatar.size.lg, height: avatar.size.lg, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
      <Icon name={icon} color={fg} />
    </View>
  );
  const things = [
    { key: 'plans', lead: <AvatarStack names={FRIENDS} on={{ fill: categoryColors.pink.soft, ring: p.paper }} /> },
    { key: 'hear', lead: disc('bell', categoryColors.blue.soft, categoryColors.on) },
    { key: 'deals', lead: disc('deal', brand.deal, brand.onDeal) },
  ] as const;
  const inset = [0, space.xxl, space.sm];
  return (
    <View style={{ gap: space.md }}>
      {things.map(({ key, lead }, i) => (
        <View
          key={key}
          style={{
            alignSelf: 'flex-start',
            width: '86%',
            marginLeft: inset[i],
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.md,
            padding: space.md,
            paddingRight: space.lg,
            borderRadius: radius.xl,
            borderCurve: 'continuous',
            backgroundColor: p.paper,
            boxShadow: shadow.sticker,
            transform: [{ rotate: stickerTilt[i] }],
          }}>
          {lead}
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText variant="headline" style={{ color: p.onPaper }}>
              {t(`welcome.things.${key}`)}
            </ThemedText>
            <ThemedText variant="subhead" style={{ color: p.onPaperMuted }}>
              {t(`welcome.things.${key}Sub`)}
            </ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}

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
            {from && name ? null : <Things />}
          </View>
          {/* The thing they tapped stands above the buttons, pushed down to the base. */}
          {from && name ? (
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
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
            </View>
          ) : null}
        </>
      )}
    </Poster>
  );
}
