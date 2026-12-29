import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';

/** The one door to the icon fonts: the platform's symbol view here, our own small fonts on the web (symbol.web.tsx). */
export { SymbolView } from 'expo-symbols';

/** The `weight` of Material Symbols' filled style (expo-symbols' own font package); iOS keeps its default weight. */
export const filled = { ios: 'unspecified', android: { name: 'MaterialSymbols_400Regular_Filled', font: MaterialSymbols_400Regular_Filled } } as const;
