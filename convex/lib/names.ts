// What a name must not be (docs/tech/SECURITY.md "Names"): every name a person types that others see goes through
// here: display names, a voter's and a plan's name, list titles. Pure and rule-based, so the same check runs in the
// app before sending (src/utils/names.ts). A filter like this stops the obvious; "Melden" and bans do the rest.
import { ConvexError } from 'convex/values';

export type NameProblem = 'rude' | 'contact';

// Strong insults, slurs and sexual words, German and English, written without umlauts (the text is folded first).
// Mild swearing ("Scheiße", "shit") is left alone, and so is every word that names a group without insulting it.
// ANYWHERE: refused inside any word ("Oberhurensohn"). Only stems no innocent word contains.
const ANYWHERE = [
  'fuck', 'fick', 'wichs', 'wixer', 'wixxer', 'wanker', 'hurenso', 'arschloch', 'asshole', 'fotze', 'missgeburt',
  'schwuchtel', 'faggot', 'kanake', 'kanacke', 'zigeuner', 'judensau', 'nigger', 'nigga', 'whore', 'retard', 'vergewaltig',
  'pedophil', 'paedophil', 'padophil', 'hitler', 'siegheil',
];
// WHOLE: refused only as a word of its own, because innocent words contain it ("Scunthorpe", "Schwarzenegger",
// "Cocktail", "Marsch", "Minute", "Ansporn", "Therapist", "Schlamperei").
const WHOLE = [
  'cunt', 'cunts', 'slut', 'sluts', 'slutty', 'bitch', 'bitches', 'cock', 'cocks', 'tit', 'tits', 'titten', 'twat', 'anal', 'rape',
  'fag', 'fags', 'kike', 'tranny', 'transe', 'tunte', 'pedo', 'paedo', 'pado', 'kys', 'hure', 'huren', 'nutte', 'nutten', 'neger', 'negerin',
  'spast', 'spasti', 'spasten', 'spacko', 'arsch', 'penis', 'pimmel', 'vagina', 'muschi', 'porn', 'porno', 'pornos', 'rapist', 'schlampe', 'schlampen',
];

// "fuuuck": every letter may repeat, and a doubled letter stays doubled, so "Niger" and "Minute" pass.
const stretched = (word: string) => [...word].map((c) => `${c}+`).join('');
const anywhere = new RegExp(ANYWHERE.map(stretched).join('|'));
const whole = new RegExp(`^(?:${WHOLE.map(stretched).join('|')})$`);
// The long stems are also looked for across spaces and dots ("huren sohn"): short ones would hit across innocent words.
const across = new RegExp(ANYWHERE.filter((w) => w.length >= 6).map(stretched).join('|'));

const LEET: Record<string, string> = { '0': 'o', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

/** Lower case, accents off ("Fötze"), ß as ss, digits and signs that stand in for letters as those letters. */
const fold = (raw: string, one: string) =>
  raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[1!|]/g, one)
    .replace(/[03457@$]/g, (c) => LEET[c]);

function rude(raw: string) {
  // "1" stands in for "i" or for "l": both readings are checked.
  return ['i', 'l'].some((one) => {
    const words = fold(raw, one).split(/[^a-z]+/).filter(Boolean);
    // "f u c k": letters standing alone are read as one word.
    const joined: string[] = [];
    let spelled = '';
    for (const w of [...words, '']) {
      if (w.length === 1) spelled += w;
      else {
        if (spelled) joined.push(spelled);
        spelled = '';
        if (w) joined.push(w);
      }
    }
    return joined.some((w) => whole.test(w) || anywhere.test(w)) || across.test(words.join(''));
  });
}

// A phone number: seven or more digits in a row, or a number that starts like one (+49…, 0371…) with its separators
// (no dots: "05.12.2026" is a date).
const PHONE = /\d{7,}|(?:^|\D)(?:\+|0)\d(?:[\s/()-]{0,2}\d){5,}/;
// A link, a mail address or a handle: "https://…", "www.…", "insta.com/lena", "@lena".
const LINK = /https?:\/\/|www\.|[a-z0-9-]\.(?:de|com|net|org|io|me|ly|gg|tv|app|eu|at|ch|co|to|cc|info|link|shop|xyz)(?![a-z])|@[a-z0-9_.]{2,}/i;

/** Why a name is refused, or null when it is fine. `contact`: a phone number, a link or a handle, which no name needs. */
export function nameProblem(raw: string): NameProblem | null {
  if (PHONE.test(raw) || LINK.test(raw)) return 'contact';
  return rude(raw) ? 'rude' : null;
}

/** The name as given, or 'bad words' / 'no contact' thrown (the app's copy: `social.names`). */
export function checkPublicName(name: string) {
  const problem = nameProblem(name);
  if (problem) throw new ConvexError(problem === 'rude' ? 'bad words' : 'no contact');
  return name;
}
