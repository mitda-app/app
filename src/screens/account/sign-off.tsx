import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';

// Drawn in docs/design/art, rendered by scripts/brand-assets.mjs. The web gets the vector file (sharp at any width).
const web = process.env.EXPO_OS === 'web';
const SKYLINE = {
  light: web ? require('@/assets/images/brand/chemnitz.svg') : require('@/assets/images/brand/chemnitz.png'),
  dark: web ? require('@/assets/images/brand/chemnitz-dark.svg') : require('@/assets/images/brand/chemnitz-dark.png'),
  w: 360,
  h: 104,
} as const;

/**
 * The foot of Einstellungen: the city drawn in the hand's flat style (the tram, the Roter Turm, the Nischel, the
 * Rathaus, the high-rise and the painted chimney), then where it is made and which version this is. Found by scrolling
 * to the very end. It stands still: nothing moves on scroll.
 */
export function SignOff() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const version = Constants.expoConfig?.version;
  return (
    <View style={{ alignItems: 'center', gap: space.md, paddingTop: space.xl }}>
      {/* Decorative: the line under it says it. As wide as the column, never wider than drawn. */}
      <Image source={SKYLINE[scheme]} contentFit="contain" accessible={false} style={{ width: '100%', maxWidth: SKYLINE.w, aspectRatio: SKYLINE.w / SKYLINE.h }} />
      <View accessible style={{ alignItems: 'center', gap: space.xxs }}>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {t('settings.madeIn')}
        </ThemedText>
        {version ? (
          <ThemedText variant="caption" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
            {t('settings.version', { version })}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}
