// Keyword guess for the deal form's alcohol choice (docs/tech/AGE.md rule 6). Only a pre-selection: the venue decides.
const SPIRITS = [
  'shot', 'shots', 'schnaps', 'schnäpse', 'kurze', 'kurzer', 'kurzen', 'longdrink', 'longdrinks', 'cocktail', 'cocktails',
  'gin', 'wodka', 'vodka', 'rum', 'whisky', 'whiskey', 'tequila', 'jägermeister', 'jäger', 'likör', 'liköre', 'aperol', 'spritz',
];
const BEER_WINE = [
  'bier', 'biere', 'freibier', 'pils', 'radler', 'pitcher', 'wein', 'weine', 'weinschorle', 'glühwein', 'sekt', 'prosecco', 'cider',
];

/** 18 for spirits words, 16 for beer / wine words, undefined when the text names neither. */
export function guessAgeMin(text: string): 16 | 18 | undefined {
  // Whole words only ("Weinheim" is no wine); split by hand because a regex word boundary stops at umlauts.
  const words = text.toLowerCase().split(/[^a-zäöüß]+/);
  return words.some((w) => SPIRITS.includes(w)) ? 18 : words.some((w) => BEER_WINE.includes(w)) ? 16 : undefined;
}
