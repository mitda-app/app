import { View, type ViewProps } from 'react-native';

import { colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

// Only Android's semantic colours need the re-render on a scheme change (React Compiler would keep the old ones): iOS and
// the web adapt in place. The platform is fixed per build, so the hook order never changes.
const useScheme = process.env.EXPO_OS === 'android' ? useColorScheme : () => null;

type ThemedViewProps = ViewProps & {
  surface?: 'background' | 'groupedBackground' | 'surface' | 'surfaceRaised' | 'fill';
};

/**
 * A `View` filled with one of the theme's semantic surface colours; it follows the colour scheme.
 * @use The background of a screen or of a full-width block: `background` (default), `groupedBackground`, `surface`, `surfaceRaised` or `fill`.
 * @not A padded box for content (`Card`). A brand surface (`Poster`, `PosterCard`). A pinned control over content (`Floating`). A fixed soft colour under text: that is a plain `View` with `OnSoft` around its text.
 */
export function ThemedView({ style, surface = 'background', ...rest }: ThemedViewProps) {
  useScheme();
  return <View style={[{ backgroundColor: colors[surface] }, style]} {...rest} />;
}
