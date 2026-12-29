/**
 * The body font's files, by the family names the theme uses (`textFont`). iOS has its own font, so it bundles none.
 * Our own copy of DM Sans with fixed-width digits: scripts/build-fonts.py.
 */
export const bodyFonts: Record<string, number> =
  process.env.EXPO_OS === 'ios'
    ? {}
    : {
        DMSans_400Regular: require('@/assets/fonts/DMSans_400Regular.ttf'),
        DMSans_600SemiBold: require('@/assets/fonts/DMSans_600SemiBold.ttf'),
        DMSans_700Bold: require('@/assets/fonts/DMSans_700Bold.ttf'),
      };

/**
 * The web's icon fonts, only the theme's icons: scripts/icon-font.py. The phones have their own. The root layout must load
 * them, although +html.tsx declares them: a web build ships only the files that code running in the browser uses.
 */
export const iconFonts: Record<string, number> =
  process.env.EXPO_OS === 'web'
    ? {
        MaterialSymbols_400Regular: require('@/assets/fonts/MaterialSymbols_400Regular.ttf'),
        MaterialSymbols_400Regular_Filled: require('@/assets/fonts/MaterialSymbols_400Regular_Filled.ttf'),
      }
    : {};
