import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { colors, iconSize, icons } from '@/constants/theme';

/** SF Symbol on iOS, Material Symbol on Android/web, from the `icons` map. Decorative unless given a label. */
export function Icon({
  name,
  size = 'body',
  color = colors.label,
  label,
}: {
  name: keyof typeof icons;
  size?: keyof typeof iconSize;
  color?: ColorValue;
  label?: string;
}) {
  return (
    <SymbolView
      name={icons[name]}
      size={iconSize[size]}
      tintColor={color as string}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'auto' : 'no-hide-descendants'}
    />
  );
}
