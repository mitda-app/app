import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { PosterCard } from '@/components/poster';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { space, touchTarget, usePoster } from '@/constants/theme';
import { t } from '@/i18n';

/**
 * The voluntary age question in the feed (docs/tech/AGE.md), as a small poster: it sells what you get
 * (only what you can get into, the deals that count for you), then one button to the sheet.
 */
export function AgeCard({ onDismiss }: { onDismiss: () => void }) {
  const router = useRouter();
  const poster = usePoster();
  const open = () => router.push('/age' as Href);
  return (
    <PosterCard>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <ThemedText variant="display" accessibilityRole="header" style={{ color: poster.fg, flex: 1 }}>
          {t('age.cardTitle')}
        </ThemedText>
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t('age.cardDismiss')}
          onPress={onDismiss}
          // Pulled into the card's padding so the visible × sits in the corner and the target stays full size.
          style={{
            width: touchTarget,
            height: touchTarget,
            margin: -space.md,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="close" size="inline" color={poster.muted} />
        </Touchable>
      </View>
      <ThemedText style={{ color: poster.muted }}>{t('age.card')}</ThemedText>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          flexWrap: 'wrap',
        }}>
        <Button label={t('age.cardCta')} onPress={open} />
        <ThemedText variant="caption" style={{ color: poster.muted, flexShrink: 1 }}>
          {t('age.cardHint')}
        </ThemedText>
      </View>
    </PosterCard>
  );
}
