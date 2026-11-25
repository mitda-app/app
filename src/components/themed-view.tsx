import { View, type ViewProps } from 'react-native';

import { colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type ThemedViewProps = ViewProps & {
  surface?: 'background' | 'groupedBackground' | 'surface' | 'surfaceRaised' | 'fill';
};

export function ThemedView({ style, surface = 'background', ...rest }: ThemedViewProps) {
  useColorScheme(); // re-render on scheme change so Android semantic colors stay current
  return <View style={[{ backgroundColor: colors[surface] }, style]} {...rest} />;
}
