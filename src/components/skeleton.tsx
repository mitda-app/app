import { View, type DimensionValue } from 'react-native';

import { colors, radius } from '@/constants/theme';

/** Static placeholder block matching the layout it stands in for (no shimmer: loading is frequent). */
export function Skeleton({ width = '100%', height }: { width?: DimensionValue; height: number }) {
  return <View style={{ width, height, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: colors.fill }} />;
}
