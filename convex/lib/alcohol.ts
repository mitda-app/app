// Words a deal with alcohol may not use (docs/tech/AGE.md "Wording"). Pure, tested; used where a deal or a campaign is saved.

// Calls for drinking a lot or fast: Partnerbedingungen § 7 (no flat rates, no drinking games).
const TOO_MUCH = /flat ?rate|(getränke|drinks?|bier|cocktail|wein|sekt|shot)s?flat(?!\p{L})|all you can drink|(?<!\p{L})(be|ver)?s[aä]uf|besoffen|sturzbetrunken|trinkspiel|drinking game|komatrink|druckbetank|trinken bis|binge drink/u;
// Speaks to minors: § 6 Abs. 5 JMStV. "Unter 18 gibt's Limo" is fine and not in here.
const TO_MINORS = /schüler|schulparty|teenie|teenager|abi ?(party|ball|feier|fahrt)|jugendparty|high ?school/u;

/** Does a text of a deal with alcohol call for heavy drinking or speak to minors? Hyphens and case don't matter. */
export const badAlcoholWords = (text: string) => {
  const plain = text.toLowerCase().replace(/[-\s]+/g, ' ');
  return TOO_MUCH.test(plain) || TO_MINORS.test(plain);
};

// Keyword guess for the deal form's alcohol choice (docs/tech/AGE.md rule 6). A pre-selection there; a giveaway's age limit may not be below it (lib/giveaway.ts).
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
