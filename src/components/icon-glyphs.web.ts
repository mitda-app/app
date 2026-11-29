/**
 * Material Symbols name → code point: the table SymbolView itself reads (src/components/icon.tsx draws the glyph on the
 * web). shortcut: a relative path, because expo-symbols doesn't export the file and a bare import warns on every bundle;
 * it breaks if node_modules moves, then ask expo-symbols to export it.
 */
export const glyphs: Record<string, number> = require('../../node_modules/expo-symbols/build/android/symbols.json');

/** The family of expo-symbols' regular Material Symbols font, declared in src/app/+html.tsx. */
export const SYMBOLS_FONT = 'MaterialSymbols_400Regular';
