import { View, type DimensionValue } from 'react-native';

import { colors, radius } from '@/constants/theme';

/**
 * Static placeholder block matching the layout it stands in for (no shimmer: loading is frequent).
 * @use The loading state of a data screen: blocks shaped like the content that is on its way (a line, a picture, a tile).
 * @not A spinner, "Loading" text or `null` while loading. An event or place page (`DetailSkeleton`). A list asked again for another day or filter (`useFadeThrough`, which shows the skeleton only when the answer is slow). Offline after 8 s
 *   (`OfflineMessage`).
 */
export function Skeleton({ width = '100%', height, round }: { width?: DimensionValue; height: number; round?: boolean }) {
  // `round`: a circle's place (the deal's time ring).
  return <View style={{ width, height, borderRadius: round ? radius.full : radius.sm, borderCurve: 'continuous', backgroundColor: colors.fill }} />;
}
