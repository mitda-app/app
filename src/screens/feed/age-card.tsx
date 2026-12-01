import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { PosterCard } from '@/components/poster';
import { StoryCard } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { space, usePoster } from '@/constants/theme';
import { t } from '@/i18n';

/**
 * The voluntary age question in the feed (docs/tech/AGE.md), as a small poster: it sells what you get
 * (only what you can get into, the deals that count for you), then one button to the sheet.
 * `compact`: as the last card of a rail (the caller gives it the rail card's width): smaller title, no hint line.
 */
export function AgeCard({ onDismiss, compact }: { onDismiss: () => void; compact?: boolean }) {
  const router = useRouter();
  const poster = usePoster();
  const open = () => router.push('/age' as Href);
  if (!compact) {
    return (
      <StoryCard crew={['bush']} align="start" title={t('age.cardTitle')} body={t('age.card')} onClose={onDismiss} closeLabel={t('age.cardDismiss')}>
        {/* The hint is fine print under the button (actions → fine print), not a second action beside it. Full ink: it
            sits where the gradient is darkest. */}
        <View style={{ alignItems: 'flex-start', gap: space.sm }}>
          <Button label={t('age.cardCta')} onPress={open} />
          <ThemedText variant="caption" style={{ color: poster.fg }}>
            {t('age.cardHint')}
          </ThemedText>
        </View>
      </StoryCard>
    );
  }
  // As the last card of a rail: no room for the crew.
  return (
    <PosterCard>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <ThemedText variant={compact ? 'displaySmall' : 'display'} accessibilityRole="header" aria-level={2} style={{ color: poster.fg, flex: 1 }}>
          {t('age.cardTitle')}
        </ThemedText>
        <IconButton
          variant="plain"
          icon="close"
          color={poster.muted}
          label={t('age.cardDismiss')}
          onPress={onDismiss}
          // Pulled into the card's padding so the visible × sits in the corner and the target stays full size.
          style={{ margin: -space.md }}
        />
      </View>
      <ThemedText variant={compact ? 'subhead' : 'body'} style={{ color: poster.muted }}>
        {t('age.card')}
      </ThemedText>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          flexWrap: 'wrap',
        }}>
        <Button label={t('age.cardCta')} onPress={open} />
        {compact ? null : (
          <ThemedText variant="caption" style={{ color: poster.muted, flexShrink: 1 }}>
            {t('age.cardHint')}
          </ThemedText>
        )}
      </View>
    </PosterCard>
  );
}
