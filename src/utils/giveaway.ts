// Verlosungen on the guest's side (convex/giveaways.ts): what the clock changes about them. Pure.
import { DAY } from '../../convex/lib/time.ts';

/** What an event row carries while its giveaway is open (`giveaway` of convex/feed.ts `eventCard`; older backends send none). */
export type EventGiveaway = { prize: string; count: number; drawAt: number };
export const openGiveaway = <T extends { drawAt: number }>(g: T | null | undefined, now: number) => (g && g.drawAt > now ? g : null);

/** "10 Tickets", "1 Ticket". Organizers write the prize in the plural: a single one of anything else is "1 × Bandshirts". */
export const prizeText = (n: number, prize: string) => (n !== 1 ? `${n} ${prize}` : /^tickets$/i.test(prize) ? `1 ${prize.slice(0, -1)}` : `1 × ${prize}`);

/** The organizer's own line as a sentence. */
export const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

export type Outcome = 'in' | 'won' | 'coming' | 'gone' | 'waiting' | 'lost' | 'off';
/** How an entry stands right now: between two runs of the server's `tick` the clock already knows more than the row. */
export const standing = (outcome: Outcome, g: { confirmBy: number | null; lastCall: number }, now: number): Outcome =>
  outcome === 'won' && g.confirmBy !== null && g.confirmBy <= now ? 'gone' : outcome === 'waiting' && g.lastCall <= now ? 'lost' : outcome;

/** How long winners had to answer in all, from the deadline alone (`confirmBy` of convex/lib/giveaway.ts: a day, or half of what was left). */
export const answerSpan = (confirmBy: number, startsAt: number) => Math.min(DAY, startsAt - confirmBy);
