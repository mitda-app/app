import { useRouter } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { slide } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { DEFAULT_CITY_NAME } from '@/utils/entry';

import { body, bold, web } from './options';

const lines = [
  ['calendar', 'about.today'],
  ['deal', 'about.deals'],
  ['transit', 'about.home'],
] as const;

/**
 * "Was ist mitda?" under the vote, for friends who came in through a WhatsApp link and have never heard of it: three
 * lines and the way to the feed, in one card so it reads as its own block under the plan. Web only (in the app
 * you already have it).
 */
export function AboutMitda() {
  const router = useRouter();
  const { city } = useCity();
  if (!web) return null;
  return (
    // The offer above it comes with the answer: this card slides down for it.
    <Animated.View layout={slide}>
      <Card style={{ gap: space.sm }}>
        <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={bold}>
          {t('about.title')}
        </ThemedText>
        {lines.map(([icon, line]) => (
          <View key={line} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <Icon name={icon} size="inline" color={colors.secondaryLabel} />
            <ThemedText variant="subhead" style={[body, { flex: 1 }]}>
              {t(line, { city: city?.name ?? DEFAULT_CITY_NAME })}
            </ThemedText>
          </View>
        ))}
        <Button variant="tonal" accessibilityRole="link" label={t('common.toFeed')} onPress={() => router.push('/')} />
      </Card>
    </Animated.View>
  );
}
