import { useContext } from 'react';
import { View } from 'react-native';

import { OnSoft, ThemedText } from '@/components/themed-text';
import { colors, onSoft, radius, space } from '@/constants/theme';

/**
 * Small factual tag (price, age, category). Not interactive.
 * @use A short fact as a tag on a card, a row (`ListRow` `badges`), a deal ticket or a detail page's title block: price, age, category, a deal's term.
 * @not Anything pressable or a filter (`Chip`). A sticker on a picture (`DealSticker`, `ProofSticker`). A live signal ("Heute was los"): it takes a line that is already there, never a new badge.
 * @limit Not interactive. On a title block's soft colour it takes the translucent ink fill by itself (`OnSoft`).
 */
export function Badge({ label, muted }: { label: string; muted?: boolean }) {
  const soft = useContext(OnSoft);
  return (
    <View
      style={{
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        paddingHorizontal: space.sm,
        paddingVertical: space.xxs,
        backgroundColor: muted ? 'transparent' : soft ? onSoft.fill : colors.fill,
        borderWidth: muted ? 1 : 0,
        borderColor: soft ? onSoft.fill : colors.separator,
      }}>
      <ThemedText variant="caption" tone={muted ? 'secondaryLabel' : 'label'} style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </ThemedText>
    </View>
  );
}
