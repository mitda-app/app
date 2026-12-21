import { View, type ColorValue } from 'react-native';

import { radius, suggest } from '@/constants/theme';

/** The seven days against each other, Monday first: the quiet one at full strength, a closed day a dot. A shape without axis or numbers: `label` says it. */
export function WeekBars({ bars, quiet, color, tile, label }: { bars: readonly number[]; quiet: number; color: ColorValue; /** In a row's tile. */ tile?: boolean; label?: string }) {
  const size = tile ? suggest.tile : suggest.week;
  return (
    <View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: size.gap, width: size.width, height: size.height }}>
      {bars.map((v, i) => (
        <View key={i} style={{ flex: 1, height: Math.max(size.dot, (v / 100) * size.height), borderRadius: radius.xs, backgroundColor: color, opacity: i + 1 === quiet ? 1 : suggest.week.faint }} />
      ))}
    </View>
  );
}
