// What a name must not be (docs/tech/SECURITY.md "Names"): every name a person types that others see goes through
// here: display names, a voter's and a plan's name, list titles. Pure and rule-based, so the same check runs in the
// app before sending (src/utils/names.ts). A filter like this stops the obvious; "Melden" and bans do the rest.
import { ConvexError } from 'convex/values';

export type NameProblem = 'rude' | 'contact';

// Strong insults, slurs and sexual words, German and English, written without umlauts (the text is folded first).
// Left alone on purpose: mild swearing ("Scheiße", "shit"), words that name a group without insulting it, and words
// that name a topic ("Vergewaltigung Prävention" is a list title).
// ANYWHERE: refused inside any word ("Oberhurensohn", "cuntface"). Only stems no innocent word contains; the few
// that do are in INNOCENT.
const ANYWHERE = [
  'fuck', 'phuck', 'hurenso', 'arschloch', 'asshole', 'fotze', 'missgeburt', 'schwuchtel', 'faggot', 'kanake', 'kanacke', 'judensau',
  'nigger', 'nigga', 'whore', 'siegheil', 'heilhitler', 'cunt', 'cocksuck', 'wichser', 'wixer', 'wixxer', 'kinderfick', 'mutterfick',
];
// WHOLE: refused only as a word of its own, with its usual forms, because innocent words and real surnames contain
// it ("Fickert", "Wichsmann", "Schwarzenegger", "Cocktail", "Marsch", "Minute", "Therapist", "Retardant").
const WHOLE = [
  'ficken', 'fickt', 'fickst', 'ficks', 'gefickt', 'fuk', 'fuker', 'fuking', 'fucc', 'wichse', 'wichsen', 'wixa', 'wixxa',
  'slut', 'sluts', 'slutty', 'bitch', 'bitches', 'cock', 'cocks', 'tit', 'tits', 'titten', 'twat', 'anal', 'rape', 'rapist', 'retard', 'retards', 'retarded',
  'fag', 'fags', 'kike', 'tranny', 'transe', 'tunte', 'pedo', 'paedo', 'pado', 'kys', 'hure', 'huren', 'nutte', 'nutten', 'neger', 'negerin',
  'spast', 'spasti', 'spastis', 'spasten', 'spastiker', 'spacko', 'arsch', 'penis', 'pimmel', 'vagina', 'muschi', 'porn', 'porno', 'pornos',
  'schlampe', 'schlampen', 'zigeuner', 'hitler', 'nazi',
];
// Words and surnames that contain a stem above and are fine. The surnames are a second guard: on an account only
// the first name is checked (`checkPersonName`), but a voter may type "Fickert".
const INNOCENT = new Set(['fick', 'ficke', 'fickel', 'ficker', 'fickert', 'fickentscher', 'fickenscher', 'wichs', 'wichsmann', 'snigger', 'sniggers', 'scunthorpe']);

// "fuuuck": every letter may repeat, and a doubled letter stays doubled, so "Niger" and "Minute" pass.
// `star`: "f*ck", a `*` may stand for any one letter.
const stretched = (word: string, star = false) => [...word].map((c) => (star ? `(?:${c}+|\\*)` : `${c}+`)).join('');
const anywhere = (star: boolean) => new RegExp(ANYWHERE.map((w) => stretched(w, star)).join('|'));
const whole = (star: boolean) => new RegExp(`^(?:${WHOLE.map((w) => stretched(w, star)).join('|')})$`);
const plain = { anywhere: anywhere(false), whole: whole(false) };
const starred = { anywhere: anywhere(true), whole: whole(true) };
// The long stems are also looked for across spaces and dots ("huren sohn"): short ones would hit across innocent words.
const across = new RegExp(ANYWHERE.filter((w) => w.length >= 6).map((w) => stretched(w)).join('|'));
// The phrases whose words pass one by one ("Fick" is a surname, "fick dich" is not).
const phrases = new RegExp(['fickdich', 'fickdein', 'fickeuch'].map((w) => stretched(w)).join('|'));

// Signs that stand in for a letter, and the Cyrillic and Greek letters that look like a Latin one.
const ALIKE: Record<string, string> = {
  '0': 'o', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's',
  а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ѕ: 's', ј: 'j',
  α: 'a', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x',
};
// Soft hyphen, zero-width characters, direction marks, the byte-order mark: invisible, so they only ever hide a word.
const HIDDEN = /[­​-‏‪-‮⁠-⁤﻿]/g;

/**
 * One reading of the text in plain lower-case letters: fullwidth and other compatibility forms as ASCII (NFKC),
 * invisible characters out, accents off ("Fötze"), ß as ss, look-alike letters, digits and signs as the letters they
 * stand for. Hyphens and apostrophes join ("Anal-ytics" is one word, and so is "huren-sohn").
 */
const fold = (raw: string, one: string) =>
  raw
    .normalize('NFKC')
    .replace(HIDDEN, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[-'’]/g, '')
    .replace(/[1!|]/g, one)
    .replace(/[^a-z*\s]/g, (c) => ALIKE[c] ?? c);

function rude(raw: string) {
  // The codes "88" and "1488" as the whole name.
  if (/^\s*(?:14)?88\s*$/.test(raw)) return true;
  // "1" stands in for "i" or for "l": both readings are checked.
  return ['i', 'l'].some((one) => {
    const words = fold(raw, one).split(/[^a-z*]+/).filter((w) => /[a-z]/.test(w));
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
    const hit = (w: string) => {
      // A star needs two letters beside it: "5***" is a rating.
      const set = w.includes('*') && w.replace(/\*/g, '').length >= 2 ? starred : plain;
      return !INNOCENT.has(w) && (set.whole.test(w) || set.anywhere.test(w));
    };
    const run = (ws: string[]) => ws.join('').replace(/\*/g, '');
    return joined.some(hit) || phrases.test(run(joined)) || across.test(run(joined.filter((w) => !INNOCENT.has(w))));
  });
}

// A phone number: seven or more digits in a row, or a number that starts like one (+49…, 0371…) with its separators
// (no dots: "05.12.2026" is a date).
const PHONE = /\d{7,}|(?:^|\D)(?:\+|0)\d(?:[\s/()-]{0,2}\d){5,}/;
// A link: a scheme, "www.", or a host with a path ("insta.com/lena"). A bare dot-word is a title ("Brunch.at").
const LINK = /https?:\/\/|www\.|[a-z0-9-]\.[a-z]{2,}\/\S/i;
// A handle or a mail address: an "@" inside a word ("lena@mail.de"), or "@" before a word that looks like a handle
// (a digit, "_" or "." in it: "@lena_04"). "@home" and "Bier @lokal" are words.
const HANDLE = /\S@[a-z0-9]|@(?=[a-z0-9_.]*(?:[0-9_]|\.[a-z0-9]))[a-z0-9_.]{2,}/i;

/** Why a name is refused, or null when it is fine. `contact`: a phone number, a link or a handle, which no name needs. */
export function nameProblem(raw: string): NameProblem | null {
  if (PHONE.test(raw) || LINK.test(raw) || HANDLE.test(raw)) return 'contact';
  return rude(raw) ? 'rude' : null;
}

/** What others see of an account's name: the first name (`firstName` in ./social.ts). */
const shown = (name: string) => name.trim().split(/\s+/)[0] ?? '';

/** The same for an account's name: only the first name is checked, because only it is ever shown. */
export const personNameProblem = (raw: string) => nameProblem(shown(raw));

const refuse = (problem: NameProblem | null) => {
  if (problem) throw new ConvexError(problem === 'rude' ? 'bad words' : 'no contact');
};

/** The name as given, or 'bad words' / 'no contact' thrown (the app's copy: `social.names`). */
export function checkPublicName(name: string) {
  refuse(nameProblem(name));
  return name;
}

/** An account's name as given, or the same errors for its first name. */
export function checkPersonName(name: string) {
  refuse(personNameProblem(name));
  return name;
}
