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

/**
 * The friend-signal line: "Lena und Max haben’s auf dem Schirm". `compact` for feed cards (one line).
 * @use Which crew members have an event or place on their radar or have been there: on feed and rail cards (`compact`) and in the title block of event and place pages.
 * @not An `AvatarStack` with a hand-written sentence beside it. Signals that are not about the crew: "Neu", "Heute was los" (the card's one label, `ProofSticker`).
 * @limit `CardFrame` already renders it from `signal`: don't add a second. Nothing without names.
 */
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
