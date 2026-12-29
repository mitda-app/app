import { useWindowDimensions, type ColorValue } from 'react-native';

import { filled, SymbolView } from '@/components/symbol';
import { colors, iconSize, icons, outlineIcons } from '@/constants/theme';

function useAndroidFontScale() {
  return useWindowDimensions().fontScale;
}
// Only Android reads the window: elsewhere every Icon would re-render on each resize (the web's window) for nothing.
// The platform is fixed per build, so the hook order never changes.
const useFontScale = process.env.EXPO_OS === 'android' ? useAndroidFontScale : () => 1;

/**
 * SF Symbol on iOS, Material Symbol on Android/web, from the `icons` map. Decorative unless given a label.
 * @use Every glyph in the app, by its name in the theme's `icons` map: an SF Symbol on iOS, a Material Symbol on Android and web.
 * @not Emoji, Ionicons, FontAwesome or a `SymbolView` in a screen: add the name to `icons` and use this. An icon that can be pressed (`IconButton`). The category art of a card without a photo (`Media`).
 * @limit Decorative unless it gets a `label`. Sizes are the `iconSize` tokens.
 */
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
  // Android: the glyph is text and grows with the font scale, so its box does too (else it clips at large text, A37)
  // and the icon keeps its size beside the text it goes with.
  const fontScale = useFontScale();
  const weight = outlineIcons.has(name) ? undefined : filled;
  if (process.env.EXPO_OS === 'web')
    return <SymbolView name={icons[name]} size={iconSize[size]} weight={weight} tintColor={color} role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label} />;
  return (
    <SymbolView
      // Android: SymbolView loads its font once, on mount, so a switch to the filled style needs a new one (else a missing-glyph box).
      key={process.env.EXPO_OS === 'android' && weight ? 'filled' : 'regular'}
      name={icons[name]}
      size={iconSize[size]}
      weight={weight}
      tintColor={color as string}
      style={process.env.EXPO_OS === 'android' ? { width: iconSize[size] * fontScale, height: iconSize[size] * fontScale } : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'auto' : 'no-hide-descendants'}
    />
  );
}
