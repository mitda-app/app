import { useContext } from 'react';
import { View, type ColorValue } from 'react-native';

import { OnSoft, ThemedText } from '@/components/themed-text';
import { categoryColors, colors, lightColors, onSoft, radius, space, type CategoryFamily, type Light } from '@/constants/theme';

/**
 * Small factual tag (price, age, category). Not interactive.
 * @use A short fact as a tag on a card, a row (`ListRow` `badges`), a deal ticket or a detail page's title block: price, age, category, a deal's term.
 * @not Anything pressable or a filter (`Chip`). A sticker on a picture (`ProofSticker`). A deal (`DealHem`, `DealMark`). A live signal ("Heute was los"): it takes a line that is already there, never a new badge.
 * @limit Not interactive. `on`: on a deal's own colour (plum, a brand's), an outlined pill in the colour of the words there: "Ab 18", "Anzeige". `family`: a state that should be seen at a glance in a list of the dashboard (live, waiting, sent back) takes one of the category colours, soft with ink on it; the word still says it. On a title block's soft colour it takes the translucent ink fill by itself (`OnSoft`).
 */
export function Badge({ label, muted, family, light, on }: { label: string; on?: ColorValue; muted?: boolean; family?: CategoryFamily; /** The state as a traffic light, like the tile beside it (`ThumbIcon`): the admin's lists. */ light?: Light }) {
  const soft = useContext(OnSoft);
  if (on)
    return (
      <View style={{ flexShrink: 0, borderRadius: radius.full, borderWidth: 1, borderColor: on, paddingHorizontal: space.sm }}>
        <ThemedText variant="captionStrong" numberOfLines={1} style={{ color: on }}>
          {label}
        </ThemedText>
      </View>
    );
  const bg = light ? lightColors[light] : family ? categoryColors[family].soft : undefined;
  return (
    <View
      style={{
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        paddingHorizontal: space.sm,
        paddingVertical: space.xxs,
        backgroundColor: bg ?? (muted ? 'transparent' : soft ? onSoft.fill : colors.fill),
        borderWidth: muted && !bg ? 1 : 0,
        borderColor: soft ? onSoft.fill : colors.separator,
      }}>
      {/* On a fixed soft colour the words are ink in light and dark. */}
      <OnSoft.Provider value={bg ? true : soft}>
        <ThemedText variant="caption" tone={muted && !bg ? 'secondaryLabel' : 'label'}>
          {label}
        </ThemedText>
      </OnSoft.Provider>
    </View>
  );
}
