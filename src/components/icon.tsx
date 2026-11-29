import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import { SymbolView } from 'expo-symbols';
import { Text, useWindowDimensions, View, type ColorValue } from 'react-native';

import { glyphs, SYMBOLS_FONT } from '@/components/icon-glyphs';
import { colors, filledIcons, iconSize, icons } from '@/constants/theme';

// Material Symbols' filled style (expo-symbols' own font package); iOS keeps its default weight.
const filled = { ios: 'unspecified', android: { name: 'MaterialSymbols_400Regular_Filled', font: MaterialSymbols_400Regular_Filled } } as const;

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
  // Android: the glyph is text and grows with the font scale, so its box does too (else it clips at large text, A37)
  // and the icon keeps its size beside the text it goes with.
  const { fontScale } = useWindowDimensions();
  if (process.env.EXPO_OS === 'web') {
    // Web: the glyph itself, in the server's HTML, so an icon shows as soon as its font is in (preloaded and declared
    // in src/app/+html.tsx). SymbolView would leave it blank until the app has loaded and fetched the font again.
    const px = iconSize[size];
    const code = glyphs[icons[name].web ?? ''];
    return (
      <View role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label} style={{ width: px, height: px }}>
        <Text selectable={false} style={{ fontFamily: filledIcons.has(name) ? filled.android.name : SYMBOLS_FONT, fontSize: px, lineHeight: px, color }}>
          {code ? String.fromCodePoint(code) : null}
        </Text>
      </View>
    );
  }
  return (
    <SymbolView
      // Android: SymbolView loads its font once, on mount, so a switch to the filled style needs a new one (else a missing-glyph box).
      key={process.env.EXPO_OS === 'android' && filledIcons.has(name) ? 'filled' : 'regular'}
      name={icons[name]}
      size={iconSize[size]}
      weight={filledIcons.has(name) ? filled : undefined}
      tintColor={color as string}
      style={process.env.EXPO_OS === 'android' ? { width: iconSize[size] * fontScale, height: iconSize[size] * fontScale } : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'auto' : 'no-hide-descendants'}
    />
  );
}
