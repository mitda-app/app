// What the "Pläne" tab decides without the screen (docs/tech/SHARING.md "Braucht dich"). Runs under node:test.

/** Owner decision (2026-12-07): a vote is ready to fix once its earliest option is this close. */
export const READY_MS = 48 * 3600_000;

/** What an open vote asks of me: fix it (mine, ready), answer it (someone else's), or nothing. */
export type Need = 'fix' | 'answer' | 'none';

type OpenPlan = { mine: boolean; voters: number; answered: number; myVotes: readonly string[]; myOut: boolean; options: readonly { startsAt: number; cancelled?: boolean }[] };

/**
 * My own vote never waits for my answer: it is ready to fix once it can be fixed (a yes is in), someone other than me
 * has answered, and the earliest option that is still on starts within 48 hours (the day itself and an evening already
 * running included); until then it runs. Someone else's vote waits for my answer while I gave none ("Ich kann diesmal
 * nicht" is one).
 */
export function needOf(plan: OpenPlan, now: number): Need {
  const said = plan.myVotes.length > 0 || plan.myOut;
  if (!plan.mine) return said ? 'none' : 'answer';
  const starts = plan.options.filter((o) => !o.cancelled).map((o) => o.startsAt);
  const others = plan.answered - Number(said);
  return plan.voters > 0 && others > 0 && starts.length > 0 && Math.min(...starts) - now <= READY_MS ? 'fix' : 'none';
}

/**
 * Nothing moves under the thumb: while the tab is on screen (`keep`) a vote stays in the group it was first seen in,
 * whatever it asks by now; away from the tab every vote goes where it belongs, so the tab is sorted on return.
 */
export const holdNeeds = (held: Readonly<Record<string, Need>>, now: Readonly<Record<string, Need>>, keep: boolean): Record<string, Need> =>
  keep ? Object.fromEntries(Object.entries(now).map(([token, need]) => [token, held[token] ?? need])) : { ...now };

// A share token is 16 random bytes in base64url (`newToken`): 22 characters, the last one carrying two bits. A plan's
// short code (the share card): 8 of the house alphabet, lowercase without look-alikes (as `convex/lib/scans.ts`).
const TOKEN = '[\\w-]{21}[AQgw]';
const CODE = '[a-hjkmnp-z2-9]{8}';
const KEY = `(${TOKEN}|${CODE})(?![\\w-])`;
// "Kneipenquiz-am-Freitag" has a token's length and alphabet: words joined by hyphens are words.
const WORDS = /^[A-Za-z]?[a-z]+(-[A-Za-z]?[a-z]+)*$/;
const escaped = (s: string) => s.replace(/[^\w-]/g, '\\$&');

/**
 * The plan in what somebody pasted, as its share token or short code: a vote link of ours (`hosts`: the app's own, e.g.
 * "mitda.de"; with the chat message around it, or the planner's own link with its key behind the `#`), the app link
 * `/get?t=…`, the app's own scheme, or the bare token or code. Undefined: not a vote link. A link to another site's
 * `/v/…` is none, and neither is a word that only has a token's length.
 */
export function linkToken(pasted: string, hosts: readonly string[]) {
  const text = pasted.trim();
  const site = `(?<![\\w.-])(?:(?:https?://)?(?:www\\.)?(?:${hosts.map(escaped).join('|')})/|mitda://)`;
  const found = new RegExp(`${site}v/${KEY}`).exec(text) ?? new RegExp(`${site}get\\?(?:[^\\s#]*&)?t=${KEY}`).exec(text);
  if (found) return found[1];
  const bare = new RegExp(`^${KEY}$`).exec(text)?.[1];
  // A code is all lowercase, so no rule tells it from an eight-letter word: the lookup answers that one.
  return bare && (bare.length === 8 || !WORDS.test(bare)) ? bare : undefined;
}
