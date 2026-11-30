import { View, type ViewProps } from 'react-native';

import { colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type ThemedViewProps = ViewProps & {
  surface?: 'background' | 'groupedBackground' | 'surface' | 'surfaceRaised' | 'fill';
};

/**
 * A `View` filled with one of the theme's semantic surface colours; it follows the colour scheme.
 * @use The background of a screen or of a full-width block: `background` (default), `groupedBackground`, `surface`, `surfaceRaised` or `fill`.
 * @not A padded box for content (`Card`). A brand surface (`Poster`, `PosterCard`). A pinned control over content (`Floating`). A fixed soft colour under text: that is a plain `View` with `OnSoft` around its text.
 */
export function ThemedView({ style, surface = 'background', ...rest }: ThemedViewProps) {
  useColorScheme(); // re-render on scheme change so Android semantic colors stay current
  return <View style={[{ backgroundColor: colors[surface] }, style]} {...rest} />;
}
