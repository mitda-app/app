// The rules behind the guided side of Mein Place (docs/tech/MANAGE.md "Guided"): when a new event
// starts, what the practice game asks, how we say hello. Pure, tested in model.test.ts. Which tip comes: convex/lib/nudges.ts.
import { DAY, fromHHMM, startOfDay } from '../../../utils/manage-dates.ts';
import { SIGN_COLORS, type SignColor } from '../../../../convex/lib/sign.ts';

/** The usual hour on the picked day; at ten in the evening "today at eight" is over, so it is tomorrow's. */
export function firstStart(time: string, day: number, now: number) {
  const at = fromHHMM(time, day);
  return at < now && startOfDay(day) === startOfDay(now) ? fromHHMM(time, startOfDay(now) + 1.5 * DAY) : at;
}

/** One phone of "Echt oder nicht?". `over`: its ring is closed, the round is gone. */
export type Card = { color: SignColor; word: string; over: boolean; real: boolean };
const DECOYS = ['Fuchs', 'Wal', 'Eule'];
/** Three phones around tonight's own sign: the real one, one with yesterday's look, one that is over. `random`: 0 to 1. */
export function practice(sign: { color: SignColor; word: string }, random: () => number = Math.random): Card[] {
  const others = SIGN_COLORS.filter((c) => c !== sign.color);
  const cards: Card[] = [
    { ...sign, over: false, real: true },
    { color: others[Math.floor(random() * others.length)], word: DECOYS.find((w) => w !== sign.word)!, over: false, real: false },
    { ...sign, over: true, real: false },
  ];
  return cards.map((card) => ({ card, at: random() })).sort((a, b) => a.at - b.at).map((x) => x.card);
}

/** Which greeting the clock asks for. */
export const greetingOf = (hour: number) => (hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 17 ? 'day' : 'evening');
