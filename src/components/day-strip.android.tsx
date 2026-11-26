import { Host } from '@expo/ui';
import { FilterChip, Text } from '@expo/ui/jetpack-compose';
import { useEffect, useRef, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { DayStripProps } from '@/components/day-strip';
import { space } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

/**
 * Android's uniform for the day strip: a scrolling row of native Material 3 filter chips. The selection animation
 * (container colour, check mark) is the system's; a sliding highlight is the iOS look. Scrolls the pick into view.
 */
export function DayStrip<T extends string>({ options, value, onChange, label }: DayStripProps<T>) {
  const reduce = useReducedMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const frames = useRef(new Map<T, { x: number; width: number }>());
  const viewport = useRef(0);
  const reveal = (to: T, animated: boolean) => {
    const frame = frames.current.get(to);
    if (frame) scroll.current?.scrollTo({ x: Math.max(0, frame.x + frame.width / 2 - viewport.current / 2), animated: animated && !reduce });
  };
  useEffect(() => {
    reveal(value, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new value scrolls
  }, [value]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={label}
      onLayout={(e) => {
        viewport.current = e.nativeEvent.layout.width;
        reveal(value, false);
      }}
      contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
      {options.map((o) => (
        <View
          key={o.value}
          onLayout={(e) => {
            frames.current.set(o.value, e.nativeEvent.layout);
            if (o.value === value) reveal(o.value, false);
          }}>
          <Host matchContents>
            <FilterChip
              selected={o.value === value}
              onClick={() => {
                if (o.value === value) return;
                haptic.select();
                onChange(o.value);
              }}>
              <FilterChip.Label>
                <Text>{o.label}</Text>
              </FilterChip.Label>
            </FilterChip>
          </Host>
        </View>
      ))}
    </ScrollView>
  );
}
