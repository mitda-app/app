import { Host } from '@expo/ui';
import { FilterChip, Text } from '@expo/ui/jetpack-compose';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import type { DayStripProps } from '@/components/day-strip';
import { space } from '@/constants/theme';
import { EdgeMask, ScrollHint, useScrollHints } from '@/components/scroll-hint';
import { haptic } from '@/utils/haptics';

/**
 * Android's uniform for the day strip: a scrolling row of native Material 3 filter chips. The selection animation
 * (container colour, check mark) is the system's; a sliding highlight is the iOS look. Scrolls the pick into view.
 */
export function DayStrip<T extends string>({ options, value, onChange, label }: DayStripProps<T>) {
  const reduce = useReducedMotion();
  const frames = useRef(new Map<T, { x: number; width: number }>());
  const viewport = useRef(0);
  const { ref: scroll, content, viewport: viewportWidth, more } = useScrollHints();
  const reveal = (to: T, animated: boolean) => {
    const frame = frames.current.get(to);
    if (frame)
      scroll.current?.scrollTo({
        x: Math.max(0, frame.x + frame.width / 2 - viewport.current / 2),
        animated: animated && !reduce,
      });
  };
  useEffect(() => {
    reveal(value, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new value scrolls
  }, [value]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <EdgeMask more={more}>
        <Animated.ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          onContentSizeChange={(w) => content.set(w)}
          accessibilityLabel={label}
          onLayout={(e) => {
            viewport.current = e.nativeEvent.layout.width;
            viewportWidth.set(viewport.current);
            reveal(value, false);
          }}
          contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}
        >
          {options.map((o) => (
            <View
              key={o.value}
              onLayout={(e) => {
                frames.current.set(o.value, e.nativeEvent.layout);
                if (o.value === value) reveal(o.value, false);
              }}
            >
              <Host matchContents>
                <FilterChip
                  selected={o.value === value}
                  onClick={() => {
                    if (o.value === value) return;
                    haptic.select();
                    onChange(o.value);
                  }}
                >
                  <FilterChip.Label>
                    <Text>{o.label}</Text>
                  </FilterChip.Label>
                </FilterChip>
              </Host>
            </View>
          ))}
        </Animated.ScrollView>
      </EdgeMask>
      <ScrollHint side="left" show={more.left} />
      <ScrollHint side="right" show={more.right} />
    </View>
  );
}
