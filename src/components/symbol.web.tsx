import type { SymbolViewProps } from 'expo-symbols';
import { Text, View } from 'react-native';

import glyphs from '@/assets/fonts/MaterialSymbols.json';

/** The families are `iconFonts` in src/constants/fonts.ts. */
export const filled = 'MaterialSymbols_400Regular_Filled';

/**
 * Web: the glyph itself, in the server's HTML, so an icon shows as soon as its font is in. expo-symbols' own view would
 * leave it blank until the app has loaded and fetched the font again, and brings the whole font and its name table.
 * @use `Icon`, and a glyph with a symbol effect on iOS (the + of an event card), with a name from the theme's `icons`.
 * @not Any other glyph (`Icon`).
 */
export function SymbolView({ name, size = 24, weight, tintColor, style, ...rest }: Omit<SymbolViewProps, 'weight'> & { weight?: typeof filled }) {
  const code = typeof name === 'object' && name.web ? (glyphs as Record<string, number>)[name.web] : undefined;
  return (
    <View {...rest} style={[{ width: size, height: size }, style]}>
      {/* design-ok: a glyph of the icon font, sized as the icon, not text */}
      <Text aria-hidden selectable={false} style={{ fontFamily: weight ?? 'MaterialSymbols_400Regular', fontSize: size, lineHeight: size, color: tintColor }}>
        {code ? String.fromCodePoint(code) : null}
      </Text>
    </View>
  );
}
