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
