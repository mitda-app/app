import { Host } from '@expo/ui';
import { FilterChip, Row, Text } from '@expo/ui/jetpack-compose';
import { onSizeChanged } from '@expo/ui/jetpack-compose/modifiers';
import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedReaction } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { DayStripProps } from '@/components/day-strip';
import { space } from '@/constants/theme';
import { edgeFade, useRevealStrip } from '@/components/scroll-hint';
import { haptic } from '@/utils/haptics';

/**
 * Android's uniform for the day strip: a scrolling row of native Material 3 filter chips. The selection animation
 * (container colour, check mark) is the system's; a sliding highlight is the iOS look. Scrolls the pick into view.
 * One Compose host for the whole row (not one per chip), and the scroll view's own fading edge instead of a mask, so
 * scrolling redraws nothing but the row. The fading edge alone says "more this way": no chevron, it sat on the chip text.
 */
export function DayStrip<T extends string>({ options, value, onChange, label }: DayStripProps<T>) {
  const { more, scroll, place } = useRevealStrip(value);
  // Each chip's width (dp), in order: a chip's frame is the widths and gaps before it.
  const [widths, setWidths] = useState<number[]>([]);
  const measured = (i: number, width: number) => setWidths((w) => (w[i] === width ? w : Object.assign([...w], { [i]: width })));
  const placeAll = useEffectEvent(() => {
    let x = 0;
    options.forEach((o, i) => {
      const w = widths[i];
      if (w === undefined) return;
      place(o.value, { x, width: w });
      x += w + space.sm;
    });
  });
  useEffect(() => placeAll(), [widths]);
  // RN draws a fading edge at full strength whatever the scroll position, so each end fades only while it hides more.
  const [ends, setEnds] = useState({ start: 0, end: 0 });
  useAnimatedReaction(
    () => ({ start: more.left.get() > 0 ? edgeFade : 0, end: more.right.get() > 0 ? edgeFade : 0 }),
    (now, before) => {
      if (now.start !== before?.start || now.end !== before?.end) scheduleOnRN(setEnds, now);
    },
  );

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Animated.ScrollView
        {...scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        fadingEdgeLength={ends}
        style={{ flex: 1 }}
        accessibilityLabel={label}>
        <Host matchContents>
          <Row horizontalArrangement={{ spacedBy: space.sm }} verticalAlignment="center">
            {options.map((o, i) => (
              <FilterChip
                key={o.value}
                selected={o.value === value}
                modifiers={[onSizeChanged(({ width }) => measured(i, width))]}
                onClick={() => {
                  if (o.value === value) return;
                  haptic.select();
                  onChange(o.value);
                }}>
                <FilterChip.Label>
                  <Text>{o.label}</Text>
                </FilterChip.Label>
              </FilterChip>
            ))}
          </Row>
        </Host>
      </Animated.ScrollView>
    </View>
  );
}
