// The words on an Instagram story sticker (docs/tech/SHARING.md "Story"), drawn by convex/card.tsx `story`.
import { dealFor } from './age.ts';
import { missingFor } from './social.ts';
import { CITY_TZ, deDateTime } from './time.ts';
import { perkText } from './perk.ts';

type Tier = { minGroupSize: number; perk: string };
export type StoryEvent = { title: string; startsAt: number; place: { name: string } | null; deal: { tiers: Tier[]; ageMin?: number | null; brand?: object | null; alcoholFree: { tiers: Tier[] } | null } | null };
export type StoryRound = { adult: boolean; people: number; spotsLeft: number; meet: 'entrance' | 'bar' | null };
export type StoryCopy = {
  kicker: string;
  title: string;
  lines: string[];
  /** The plum band: the group deal. `lead` in the display font ("4+"). */
  hem: { lead: string | null; text: string } | null;
  seats: { taken: number; free: number } | null;
  foot: string;
};

const seatsWord = (n: number) => `${n} ${n === 1 ? 'Platz' : 'Plätze'}`;

/** For an event, or an open round at it. Fixed German copy, never a person's name (a story is public). `say`: the event's Place put its own sentence there (convex/posts.ts). */
export function storyCopy(e: StoryEvent, round: StoryRound | null, say?: string | null): StoryCopy {
  const kicker = [deDateTime(e.startsAt, CITY_TZ), e.place?.name].filter(Boolean).join(' · ');
  if (!round) {
    // Anyone may see a story: the deal as an unknown age gets it, with its age beside it (docs/tech/AGE.md).
    const ageMin = e.deal?.ageMin ?? null;
    const pick = e.deal && dealFor({ ...e.deal, ageMin }, undefined);
    const tier = pick?.deal.tiers[0];
    return {
      kicker,
      title: e.title,
      lines: [say ?? 'Kommt wer mit?'],
      hem: tier ? { lead: `${tier.minGroupSize}+`, text: `${perkText(tier.perk)}${pick?.kind === 'full' && ageMin !== null ? ` (ab ${ageMin})` : ''}` } : null,
      seats: null,
      foot: 'mitda.de',
    };
  }
  // Under-18 rounds only ever see the alcohol-free variant; without one there is no hem.
  const tier = round.adult ? e.deal?.tiers[0] : e.deal?.alcoholFree?.tiers[0];
  const missing = tier ? missingFor(tier.minGroupSize, round.people) : 0;
  const meet = round.meet === 'bar' ? 'Treffpunkt: an der Bar' : round.meet ? 'Treffpunkt: vorm Eingang' : null;
  return {
    kicker,
    title: e.title,
    lines: [`Offene Runde: wir sind ${round.people}, noch ${seatsWord(round.spotsLeft)}.`, ...(meet ? [meet] : [])],
    // Only a goal the people who join can reach.
    hem: tier && missing > 0 && missing <= round.spotsLeft ? { lead: null, text: `Noch ${missing}, dann: ${perkText(tier.perk)}` } : null,
    // A dot per person: the host's group is at most 10, the seats at most 6 (lib/social.ts).
    seats: { taken: round.people, free: round.spotsLeft },
    foot: 'Mitkommen? mitda.de',
  };
}
