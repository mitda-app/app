import { View } from 'react-native';

import { AvatarStack } from '@/components/avatar-stack';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { people } from '@/utils/people';

/**
 * The crew members one line names. `how`: they have been there and said so the morning after (docs/tech/VISITS.md);
 * unset = they have it "auf dem Schirm". A tag on the array, so everything that hands "the names" on stays as it is.
 */
export type Names = string[] & { how?: 'super' | 'been' };

/** The friend-signal line: "Lena und Max haben’s auf dem Schirm". `compact` for feed cards (one line). */
export function CrewSignal({ names, compact }: { names: Names | undefined; compact?: boolean }) {
  if (!names?.length) return null;
  const sentence = t(names.how === 'super' ? 'visits.crew.super' : names.how === 'been' ? 'visits.crew.been' : 'social.crew.signal', { who: people(names), count: names.length });
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={sentence} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <AvatarStack names={names} size="sm" max={3} />
      <ThemedText variant={compact ? 'caption' : 'subhead'} tone={compact ? 'secondaryLabel' : 'label'} numberOfLines={compact ? 1 : undefined} style={{ flex: 1 }}>
        {sentence}
      </ThemedText>
    </View>
  );
}
