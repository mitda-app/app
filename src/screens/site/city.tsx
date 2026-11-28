// "Chemnitz ist nicht tot." told over the empty Markt (owner, 2026-11-28): a photo card with the line on an ink scrim.
// Used by the start page's why band and the /about hero. The photo is Unsplash (free to use, credit is courtesy).
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Linking, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandArt, brandBody, radius, siteCity, space } from '@/constants/theme';
import { t } from '@/i18n';

import { m } from './motion';
import { onInk } from './shell';

const web = process.env.EXPO_OS === 'web';
const PHOTO = require('@/assets/images/site-chemnitz.jpg');
const SOURCE = 'https://unsplash.com/de/fotos/ein-grosses-gebaude-mit-einem-uhrturm-darauf-XphC-wuuV0o';

/** `children`: the title and its lines, in `onInk` colours (they stand on the scrim). */
export function CityPhoto({ children }: { children: ReactNode }) {
  return (
    <View {...m('reveal')} style={{ minHeight: siteCity.minHeight, justifyContent: 'flex-end', borderRadius: radius.xxl * 1.5, borderCurve: 'continuous', overflow: 'hidden' }}>
      {/* Taller than the card and drifting against it (motion.tsx `para`): the square behind the line, further away. */}
      <View {...m('para', -4)} style={{ position: 'absolute', left: 0, right: 0, top: -siteCity.drift, bottom: -siteCity.drift }}>
        <Image source={PHOTO} accessibilityLabel={t('site.city.alt')} contentFit="cover" contentPosition="center" style={{ position: 'absolute', inset: 0 } as object} />
      </View>
      <View style={[{ position: 'absolute', inset: 0 } as object, web ? ({ backgroundImage: siteCity.scrim } as object) : { backgroundColor: siteCity.scrimNative }]} />
      <Touchable accessibilityRole="link" onPress={() => Linking.openURL(SOURCE)} style={{ position: 'absolute', top: space.md, right: space.md, paddingHorizontal: space.sm, paddingVertical: space.xxs, borderRadius: radius.full, backgroundColor: brandArt.credit.bg }} hitSlop={space.sm}>
        {/* The app's photo-credit tag (Media), so a stock photo reads the same everywhere. */}
        <ThemedText variant="caption" style={[brandBody, { color: brandArt.credit.fg }]}>
          {t('site.city.credit')}
        </ThemedText>
      </Touchable>
      <View style={{ padding: space.xl, gap: space.md }}>{children}</View>
    </View>
  );
}
